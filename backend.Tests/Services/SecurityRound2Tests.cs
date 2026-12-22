using backend.Data;
using backend.Interfaces;
using backend.Models;
using backend.Security;
using backend.Services;
using Google.Apis.Auth;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace backend.Tests.Services
{
    public class SecurityRound2Tests
    {
        private static AppDbContext CreateContext() => new(
            new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

        private static AuthService GoogleService(AppDbContext context, string email, string name)
        {
            var tokens = new Mock<ITokenService>();
            tokens.Setup(t => t.GenerateAccessToken(It.IsAny<User>())).Returns("access");
            tokens.Setup(t => t.GenerateRefreshToken()).Returns("refresh");
            tokens.Setup(t => t.HashToken(It.IsAny<string>())).Returns<string>(s => $"hashed-{s}");
            tokens.Setup(t => t.VerifyGoogleIdTokenAsync(It.IsAny<string>())).ReturnsAsync(
                new GoogleJsonWebSignature.Payload { Email = email, EmailVerified = true, Subject = "g-1", Name = name });
            return new AuthService(context, tokens.Object, Mock.Of<ILogger<AuthService>>());
        }

        [Fact]
        public async Task GoogleLogin_FirstLink_RemovesPasswordAndSessionsSetBySomeoneElse()
        {
            using var context = CreateContext();
            var user = new User { Username = "victim", Email = "victim@test.com", PasswordHash = "attackers-hash" };
            context.Users.Add(user);
            await context.SaveChangesAsync();
            context.RefreshTokens.Add(new RefreshToken { UserId = user.Id, TokenHash = "attackers-session", ExpiresAt = DateTime.UtcNow.AddDays(7) });
            await context.SaveChangesAsync();

            Assert.True((await GoogleService(context, "victim@test.com", "Victim").GoogleLoginAsync("t")).Success);

            Assert.Null(user.PasswordHash);
            Assert.Equal("hashed-refresh", Assert.Single(context.RefreshTokens).TokenHash);
        }

        [Fact]
        public async Task GoogleLogin_AlreadyLinked_KeepsOtherSessions()
        {
            using var context = CreateContext();
            var user = new User { Username = "diar", Email = "d@test.com", GoogleId = "g-1", PasswordHash = "hash" };
            context.Users.Add(user);
            await context.SaveChangesAsync();
            context.RefreshTokens.Add(new RefreshToken { UserId = user.Id, TokenHash = "phone", ExpiresAt = DateTime.UtcNow.AddDays(7) });
            await context.SaveChangesAsync();

            await GoogleService(context, "d@test.com", "Diar").GoogleLoginAsync("t");

            Assert.Equal("hash", user.PasswordHash);
            Assert.Equal(2, context.RefreshTokens.Count());
        }

        [Theory]
        [InlineData("Maya", "maya1")] // taken as "MAYA": capitals don't make it a different name
        [InlineData("Jo <b>Lee</b> @admin", "joblee"+"badmin")]
        [InlineData("李", "user")]
        public async Task GoogleSignUp_UsernameFollowsSignUpRules(string name, string expected)
        {
            using var context = CreateContext();
            context.Users.Add(new User { Username = "MAYA", Email = "other@test.com" });
            await context.SaveChangesAsync();

            await GoogleService(context, "new@test.com", name).GoogleLoginAsync("t");

            Assert.Equal(expected, context.Users.Single(u => u.Email == "new@test.com").Username);
        }

        [Theory]
        [InlineData("https://res.cloudinary.com/mine/image/upload/v1/odinbook/a.jpg", true)]
        [InlineData("https://res.cloudinary.com/mine/../evil/a.jpg", false)]
        [InlineData("https://res.cloudinary.com/mine/%2e%2E/evil/a.jpg", false)]
        [InlineData("https://res.cloudinary.com/mine/..\\evil/a.jpg", false)]
        public void ImagePolicy_RefusesPathsThatLeaveTheAccount(string url, bool allowed)
        {
            var config = new ConfigurationBuilder().AddInMemoryCollection(
                new Dictionary<string, string?> { ["Cloudinary:CloudName"] = "mine" }).Build();
            Assert.Equal(allowed, new ImageUrlPolicy(config).IsAllowed(url));
        }

        [Fact]
        public async Task Suggestions_AreCapped()
        {
            using var context = CreateContext();
            for (var i = 0; i < FollowService.MaxSuggestions + 10; i++)
                context.Users.Add(new User { Username = $"u{i}", Email = $"u{i}@test.com" });
            await context.SaveChangesAsync();

            var list = await new FollowService(context).GetAvailableFriendsAsync(context.Users.First().Id);
            Assert.Equal(FollowService.MaxSuggestions, list.Count);
        }
    }
}
