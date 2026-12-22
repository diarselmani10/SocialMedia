
using backend.Data;
using backend.DTOs;
using backend.Interfaces;
using backend.Models;
using backend.Security;
using Microsoft.EntityFrameworkCore;

namespace backend.Services
{
    public class AuthService : IAuthService
    {
        private readonly AppDbContext _context;
        private readonly ITokenService _tokenService;
        private readonly ILogger<AuthService> _logger;

        private readonly ILoginThrottle? _throttle;

        // A real bcrypt hash of a random value, checked when there's no account to compare against.
        private static readonly string TimingDummyHash = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString());

        public AuthService(AppDbContext context, ITokenService tokenService, ILogger<AuthService> logger, ILoginThrottle? throttle = null)
        {
            _context = context;
            _tokenService = tokenService;
            _logger = logger;
            _throttle = throttle;
        }

        public async Task<RegisterResult> RegisterAsync(RegisterDto dto)
        {
            // Usernames are public, so saying one is taken reveals nothing new.
            if (await _context.Users.AnyAsync(u => u.Username.ToLower() == dto.Username.ToLower()))
                return RegisterResult.UsernameTaken;

            // An existing email gets the same reply as a new account (and takes as long,
            // thanks to the hash), so the form can't be used to find out who's registered.
            if (await _context.Users.AnyAsync(u => u.Email.ToLower() == dto.Email.ToLower()))
            {
                BCrypt.Net.BCrypt.HashPassword(dto.Password);
                _logger.LogInformation("Sign-up with an email that already has an account");
                return RegisterResult.EmailAlreadyRegistered;
            }

            var user = new User
            {
                Username = dto.Username,
                Email = dto.Email,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password)
            };

            _context.Users.Add(user);
            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // Someone took the name or email between the checks above and this save.
                _context.Entry(user).State = EntityState.Detached;
                if (await _context.Users.AnyAsync(u => u.Email.ToLower() == dto.Email.ToLower()))
                    return RegisterResult.EmailAlreadyRegistered;
                if (await _context.Users.AnyAsync(u => u.Username.ToLower() == dto.Username.ToLower()))
                    return RegisterResult.UsernameTaken;
                throw;
            }
            _logger.LogInformation("User registered {UserId} {Username}", user.Id, user.Username);

            return RegisterResult.Success;
        }

        public async Task<LoginResult> LoginAsync(LoginDto dto)
        {
            // Too many wrong passwords for this account: refuse without checking.
            var lockedFor = _throttle?.LockedFor(dto.Email);
            if (lockedFor != null)
            {
                _logger.LogWarning("Login refused: account locked after repeated failures");
                return new LoginResult { Success = false, LockedFor = lockedFor };
            }

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == dto.Email.ToLower());

            // Always run one password check, even for unknown emails or Google-only accounts,
            // so the response time doesn't reveal which emails have accounts.
            var hash = string.IsNullOrEmpty(user?.PasswordHash) ? null : user.PasswordHash;
            var passwordOk = BCrypt.Net.BCrypt.Verify(dto.Password, hash ?? TimingDummyHash) && hash != null;
            if (user == null || !passwordOk)
            {
                _throttle?.RecordFailure(dto.Email);
                _logger.LogWarning("Failed login attempt (user {UserId})", user?.Id); // no email address in the logs
                return new LoginResult { Success = false };
            }

            _throttle?.Reset(dto.Email);

            _logger.LogInformation("User {UserId} logged in successfully", user.Id);
            return await IssueTokensAsync(user);
        }

        public async Task<RefreshResult> RefreshAsync(string? refreshTokenCookie)
        {
            if (string.IsNullOrEmpty(refreshTokenCookie))
                return new RefreshResult { Success = false };

            var hashedToken = _tokenService.HashToken(refreshTokenCookie);
            var tokenEntity = await _context.RefreshTokens
                .FirstOrDefaultAsync(rt => rt.TokenHash == hashedToken);

            if (tokenEntity == null || tokenEntity.ExpiresAt < DateTime.UtcNow)
                return new RefreshResult { Success = false };

            var user = await _context.Users.FindAsync(tokenEntity.UserId);
            if (user == null)
                return new RefreshResult { Success = false };

            var newAccessToken = _tokenService.GenerateAccessToken(user);
            var newRawRefreshToken = _tokenService.GenerateRefreshToken();
            var newHashedToken = _tokenService.HashToken(newRawRefreshToken);

            var newRefreshTokenEntity = new RefreshToken
            {
                UserId = user.Id,
                TokenHash = newHashedToken,
                ExpiresAt = DateTime.UtcNow.AddDays(7)
            };

            _context.RefreshTokens.Add(newRefreshTokenEntity);
            _context.RefreshTokens.Remove(tokenEntity);
            try
            {
                await _context.SaveChangesAsync(); // single save instead of two round trips
            }
            catch (DbUpdateConcurrencyException)
            {
                // The same token was used twice at once; only the first use counts.
                return new RefreshResult { Success = false };
            }

            return new RefreshResult
            {
                Success = true,
                AccessToken = newAccessToken,
                RawRefreshToken = newRawRefreshToken,
                RefreshTokenExpiresAt = newRefreshTokenEntity.ExpiresAt
            };
        }

        public async Task LogoutAsync(string? refreshTokenCookie)
        {
            if (string.IsNullOrEmpty(refreshTokenCookie)) return;

            var hashedToken = _tokenService.HashToken(refreshTokenCookie);
            var tokenEntity = await _context.RefreshTokens
                .FirstOrDefaultAsync(rt => rt.TokenHash == hashedToken);

            if (tokenEntity != null)
            {
                _context.RefreshTokens.Remove(tokenEntity);
                await _context.SaveChangesAsync();
            }
        }
        public async Task<LoginResult> GoogleLoginAsync(string idToken)
        {
            var payload = await _tokenService.VerifyGoogleIdTokenAsync(idToken);
            if (payload == null || !payload.EmailVerified)
            {
                _logger.LogWarning("Invalid or unverified Google ID token");
                return new LoginResult { Success = false };
            }

            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == payload.Email.ToLower());

            if (user == null)
            {
                user = new User
                {
                    Username = await GenerateUniqueUsernameAsync(payload.Name ?? payload.Email),
                    Email = payload.Email,
                    GoogleId = payload.Subject,
                    ProfilePic = payload.Picture
                };

                _context.Users.Add(user);
                await _context.SaveChangesAsync();
                _logger.LogInformation("New user registered via Google: {UserId} {Username}", user.Id, user.Username);
            }
            else if (user.GoogleId == null)
            {
                // Existing email/password account — link the Google identity.
                // Sign-up doesn't verify emails, so whoever set this password may not own
                // the address. Google just proved who does: drop the old password and
                // sessions, or an impostor could keep reading the real owner's account.
                user.GoogleId = payload.Subject;
                user.PasswordHash = null;
                _context.RefreshTokens.RemoveRange(
                    await _context.RefreshTokens.Where(rt => rt.UserId == user.Id).ToListAsync());
                _logger.LogInformation("Google linked to user {UserId}; password sign-in removed", user.Id);
                await _context.SaveChangesAsync();
            }

            return await IssueTokensAsync(user);
        }

        // Creates a new refresh token for the user and, in the same save, removes
        // that user's expired tokens so the table doesn't grow forever.
        private async Task<LoginResult> IssueTokensAsync(User user)
        {
            var accessToken = _tokenService.GenerateAccessToken(user);
            var rawRefreshToken = _tokenService.GenerateRefreshToken();

            var refreshTokenEntity = new RefreshToken
            {
                UserId = user.Id,
                TokenHash = _tokenService.HashToken(rawRefreshToken),
                ExpiresAt = DateTime.UtcNow.AddDays(7)
            };

            var now = DateTime.UtcNow;
            var expired = await _context.RefreshTokens
                .Where(rt => rt.UserId == user.Id && rt.ExpiresAt < now)
                .ToListAsync();
            _context.RefreshTokens.RemoveRange(expired);

            _context.RefreshTokens.Add(refreshTokenEntity);
            await _context.SaveChangesAsync();

            return new LoginResult
            {
                Success = true,
                AccessToken = accessToken,
                RawRefreshToken = rawRefreshToken,
                RefreshTokenExpiresAt = refreshTokenEntity.ExpiresAt
            };
        }

        private async Task<string> GenerateUniqueUsernameAsync(string baseName)
        {
            // Same rules as the sign-up form, so a Google display name can't contain odd
            // characters or copy an existing username with different capitals.
            var clean = new string(baseName.ToLowerInvariant()
                .Where(c => char.IsAsciiLetterOrDigit(c) || c is '_' or '.').Take(24).ToArray());
            if (clean.Length < 3) clean = "user" + clean;

            var candidate = clean;
            var suffix = 0;
            while (await _context.Users.AnyAsync(u => u.Username.ToLower() == candidate))
            {
                suffix++;
                candidate = $"{clean}{suffix}";
            }
            return candidate;
        }

    }

}