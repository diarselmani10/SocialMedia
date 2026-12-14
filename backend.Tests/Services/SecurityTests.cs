using backend.Data;
using backend.DTOs;
using backend.Interfaces;
using backend.Models;
using backend.Security;
using backend.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Moq;

namespace backend.Tests.Services
{
    /// <summary>Fixes for the 2026-12-14 security test (S-1 signing key, S-2 password guessing).</summary>
    public class SecurityTests
    {
        private sealed class ManualClock : TimeProvider
        {
            public DateTimeOffset Now { get; set; } = new(2026, 12, 14, 12, 0, 0, TimeSpan.Zero);
            public override DateTimeOffset GetUtcNow() => Now;
        }

        private static LoginThrottle Throttle(ManualClock clock, int max = 5, int minutes = 15) =>
            new(Options.Create(new RateLimitSettings { FailedLoginsPerAccount = max, LockoutMinutes = minutes }), clock);

        // ---------- S-1: signing key ----------

        [Theory]
        [InlineData(null, "it is not set")]
        [InlineData("   ", "it is not set")]
        [InlineData("PLACEHOLDER_JWT_KEY_SECRETS_ARE_SET_IN_RENDER_123", "it is the placeholder from the public code")]
        [InlineData("too-short-key", "it is shorter than 32 characters")]
        public void JwtKeyCheck_RejectsKeysAnyoneCouldKnow(string? key, string expected)
        {
            Assert.Equal(expected, JwtKeyCheck.Problem(key));
        }

        [Fact]
        public void JwtKeyCheck_AcceptsALongRandomKey()
        {
            Assert.Null(JwtKeyCheck.Problem("q8V2mZ7rT1xW4bN9cF6hJ3kL0pS5uY2a"));
        }

        [Fact]
        public void AppSettings_ShipsNoUsableKey()
        {
            var path = Path.Combine(AppContext.BaseDirectory, "appsettings.json");
            var key = System.Text.Json.JsonDocument.Parse(File.ReadAllText(path))
                .RootElement.GetProperty("Jwt").GetProperty("Key").GetString();
            Assert.NotNull(JwtKeyCheck.Problem(key));
        }

        // ---------- S-2: account lock ----------

        [Fact]
        public void LoginThrottle_LocksAfterTooManyFailures_ThenUnlocks()
        {
            var clock = new ManualClock();
            var throttle = Throttle(clock);

            for (int i = 0; i < 4; i++) throttle.RecordFailure("Alex@Demo.dev");
            Assert.Null(throttle.LockedFor("alex@demo.dev"));   // 4 failures: still allowed

            throttle.RecordFailure("alex@demo.dev");
            Assert.Equal(TimeSpan.FromMinutes(15), throttle.LockedFor("ALEX@demo.dev")); // case-insensitive

            clock.Now = clock.Now.AddMinutes(15);
            Assert.Null(throttle.LockedFor("alex@demo.dev"));   // old failures aged out
        }

        [Fact]
        public void LoginThrottle_ResetClearsFailures_AndAccountsAreSeparate()
        {
            var clock = new ManualClock();
            var throttle = Throttle(clock, max: 2);
            throttle.RecordFailure("a@x.dev"); throttle.RecordFailure("a@x.dev");
            Assert.NotNull(throttle.LockedFor("a@x.dev"));
            Assert.Null(throttle.LockedFor("b@x.dev"));
            throttle.Reset("a@x.dev");
            Assert.Null(throttle.LockedFor("a@x.dev"));
        }

        [Fact]
        public async Task LoginAsync_LocksTheAccount_EvenForTheRightPassword_AndSuccessResets()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
            using var context = new AppDbContext(options);
            context.Users.Add(new User { Username = "alex", Email = "alex@demo.dev", PasswordHash = BCrypt.Net.BCrypt.HashPassword("Password123") });
            await context.SaveChangesAsync();

            var tokens = new Mock<ITokenService>();
            tokens.Setup(t => t.GenerateAccessToken(It.IsAny<User>())).Returns("access");
            tokens.Setup(t => t.GenerateRefreshToken()).Returns("refresh");
            tokens.Setup(t => t.HashToken(It.IsAny<string>())).Returns<string>(s => "h" + s);
            var clock = new ManualClock();
            var service = new AuthService(context, tokens.Object, Mock.Of<ILogger<AuthService>>(), Throttle(clock, max: 3));

            // A good login clears earlier failures.
            await service.LoginAsync(new LoginDto { Email = "alex@demo.dev", Password = "wrong1" });
            Assert.True((await service.LoginAsync(new LoginDto { Email = "alex@demo.dev", Password = "Password123" })).Success);

            for (int i = 0; i < 3; i++)
                Assert.False((await service.LoginAsync(new LoginDto { Email = "alex@demo.dev", Password = "guess" + i })).Success);

            var locked = await service.LoginAsync(new LoginDto { Email = "alex@demo.dev", Password = "Password123" });
            Assert.False(locked.Success);
            Assert.NotNull(locked.LockedFor);

            clock.Now = clock.Now.AddMinutes(16);
            Assert.True((await service.LoginAsync(new LoginDto { Email = "alex@demo.dev", Password = "Password123" })).Success);
        }
    }
}
