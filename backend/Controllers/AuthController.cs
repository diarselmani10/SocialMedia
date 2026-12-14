using backend.DTOs;
using backend.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using backend.Security;

namespace backend.Controllers
{
    [Route("api/auth")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;

        public AuthController(IAuthService authService)
        {
            _authService = authService;
        }

        [HttpPost("register")]
        [EnableRateLimiting(RateLimitPolicies.Signup)]
        public async Task<IActionResult> Register([FromBody] RegisterDto dto)
        {
            var result = await _authService.RegisterAsync(dto);
            if (result == RegisterResult.UsernameTaken)
                return BadRequest(new { error = "That username is taken. Try another one." });
            // Success and "email already registered" get the same reply on purpose.

            return Ok("User registered successfully.");
        }

        [HttpPost("login")]
        [EnableRateLimiting(RateLimitPolicies.Login)]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            var result = await _authService.LoginAsync(dto);
            if (result.LockedFor is { } wait)
            {
                var minutes = Math.Max(1, (int)Math.Ceiling(wait.TotalMinutes));
                Response.Headers.RetryAfter = ((int)Math.Ceiling(wait.TotalSeconds)).ToString();
                return StatusCode(StatusCodes.Status429TooManyRequests, new
                {
                    error = $"Too many wrong passwords. For your security, this account is locked for {minutes} minute{(minutes == 1 ? "" : "s")}."
                });
            }
            if (!result.Success)
                return Unauthorized(new { error = "Invalid username or password" });

            SetRefreshTokenCookie(result.RawRefreshToken!, result.RefreshTokenExpiresAt);
            return Ok(new { accessToken = result.AccessToken });
        }

        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh()
        {
            var refreshTokenCookie = Request.Cookies["refreshToken"];
            var result = await _authService.RefreshAsync(refreshTokenCookie);

            if (!result.Success)
                return Unauthorized(new { error = "Invalid or expired refresh token." });

            SetRefreshTokenCookie(result.RawRefreshToken!, result.RefreshTokenExpiresAt);
            return Ok(new { accessToken = result.AccessToken });
        }

        [HttpPost("logout")]
        public async Task<IActionResult> Logout()
        {
            var refreshTokenCookie = Request.Cookies["refreshToken"];
            await _authService.LogoutAsync(refreshTokenCookie);

            Response.Cookies.Delete("refreshToken");
            return Ok();
        }

        private void SetRefreshTokenCookie(string rawRefreshToken, DateTime expiresAt)
        {
            Response.Cookies.Append("refreshToken", rawRefreshToken, new CookieOptions
            {
                HttpOnly = true,
                Secure = true,
                SameSite = SameSiteMode.Lax, // the API is same-site via the Vercel proxy; Lax stops other sites sending it
                Expires = expiresAt
            });
        }

        [HttpPost("google")]
        [EnableRateLimiting(RateLimitPolicies.Login)]
        public async Task<IActionResult> GoogleLogin([FromBody] GoogleLoginDto dto)
        {
            var result = await _authService.GoogleLoginAsync(dto.IdToken);
            if (!result.Success)
                return Unauthorized(new { error = "Invalid Google token." });

            SetRefreshTokenCookie(result.RawRefreshToken!, result.RefreshTokenExpiresAt);
            return Ok(new { accessToken = result.AccessToken });
        }
    }
}