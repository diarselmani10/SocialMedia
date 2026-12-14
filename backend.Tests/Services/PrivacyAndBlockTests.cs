using backend.Data;
using backend.DTOs;
using backend.Interfaces;
using backend.Models;
using backend.Security;
using backend.Services;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Moq;
using backend.Hubs;

namespace backend.Tests.Services
{
    /// <summary>Private accounts (S-5), blocking (S-6), image addresses (S-3), missing users (S-4).</summary>
    public class PrivacyAndBlockTests
    {
        private static async Task<AppDbContext> SeedAsync()
        {
            var context = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
            context.Users.Add(new User { Id = 1, Username = "alice", Email = "alice@t.com" });
            context.Users.Add(new User { Id = 2, Username = "priv", Email = "priv@t.com", IsPrivate = true });
            context.Users.Add(new User { Id = 3, Username = "pub", Email = "pub@t.com" });
            context.Posts.Add(new Post { Id = 10, UserId = 2, Content = "private #secret", CreatedAt = DateTime.UtcNow });
            context.Posts.Add(new Post { Id = 11, UserId = 3, Content = "public #open", CreatedAt = DateTime.UtcNow });
            await context.SaveChangesAsync();
            return context;
        }

        private static ConversationService Chats(AppDbContext c)
        {
            var hub = new Mock<IHubContext<ChatHub>>();
            var clients = new Mock<IHubClients>();
            clients.Setup(x => x.Group(It.IsAny<string>())).Returns(Mock.Of<IClientProxy>());
            hub.Setup(h => h.Clients).Returns(clients.Object);
            return new ConversationService(c, hub.Object);
        }

        // ---------- Private accounts ----------

        [Fact]
        public async Task PrivatePosts_AreHiddenEverywhere_UntilTheFollowIsApproved()
        {
            using var c = await SeedAsync();
            var posts = new PostService(c);

            Assert.DoesNotContain(await posts.GetExploreAsync(1), p => p.Id == 10);
            Assert.Empty(await posts.GetPostsByUserAsync(2, 1));
            Assert.Null(await posts.GetPostByIdAsync(10, 1));
            Assert.Empty(await posts.GetPostsByTagAsync("secret", 1));
            Assert.DoesNotContain(await posts.GetTrendingTagsAsync(), t => t.Tag == "secret");
            Assert.Equal(LikeResult.PostNotFound, await new LikeService(c).LikePostAsync(10, 1));
            Assert.Null(await new CommentService(c).AddCommentAsync(10, 1, new CommentDto { Content = "hi" }));

            // The owner sees their own posts.
            Assert.Single(await posts.GetPostsByUserAsync(2, 2));

            // Request, approve, then visible.
            Assert.Equal(SendFollowResult.Success, await new FollowService(c).SendFollowRequestAsync(1, 2));
            Assert.Empty(await posts.GetPostsByUserAsync(2, 1));
            await new FollowService(c).AcceptFollowRequestAsync(2, 1);
            Assert.Single(await posts.GetPostsByUserAsync(2, 1));
            Assert.NotNull(await posts.GetPostByIdAsync(10, 1));
        }

        [Fact]
        public async Task FollowingAPublicAccount_IsInstant_AndNotifies()
        {
            using var c = await SeedAsync();
            Assert.Equal(SendFollowResult.Followed, await new FollowService(c).SendFollowRequestAsync(1, 3));
            Assert.Equal(FollowStatus.Accepted, (await c.Follows.SingleAsync()).Status);
            Assert.Equal("follow", (await c.Notifications.SingleAsync()).Type);
        }

        [Fact]
        public async Task GoingPublic_ApprovesWaitingRequests()
        {
            using var c = await SeedAsync();
            await new FollowService(c).SendFollowRequestAsync(1, 2);
            var (result, _) = await new UserService(c).UpdateProfileAsync(2, new UpdateProfileDto { IsPrivate = false });
            Assert.Equal(UpdateProfileResult.Success, result);
            Assert.Equal(FollowStatus.Accepted, (await c.Follows.SingleAsync()).Status);
        }

        [Fact]
        public async Task Profile_SaysWhetherYouCanSeePosts()
        {
            using var c = await SeedAsync();
            var users = new UserService(c);
            Assert.False((await users.GetUserByIdAsync(2, 1))!.CanSeePosts);
            Assert.True((await users.GetUserByIdAsync(2, 1))!.IsPrivate);
            Assert.True((await users.GetUserByIdAsync(3, 1))!.CanSeePosts);
            Assert.True((await users.GetUserByIdAsync(2, 2))!.CanSeePosts);
        }

        // ---------- Blocking ----------

        [Fact]
        public async Task Blocking_StopsMessagesFollowsAndPosts_BothWays_AndRemovesFollows()
        {
            using var c = await SeedAsync();
            var users = new UserService(c);
            await new FollowService(c).SendFollowRequestAsync(1, 3);              // alice follows pub
            var (_, convId) = await Chats(c).StartConversationAsync(1, 3);

            Assert.Equal(BlockResult.Success, await users.BlockAsync(3, 1));      // pub blocks alice

            Assert.Empty(c.Follows);
            Assert.Equal(StartConversationResult.Blocked, (await Chats(c).StartConversationAsync(1, 3)).Result);
            Assert.Equal(SendMessageResult.Blocked, (await Chats(c).SendMessageAsync(convId!.Value, 1, new SendMessageDto { Content = "hi" })).Item1);
            Assert.Equal(SendMessageResult.Blocked, (await Chats(c).SendMessageAsync(convId.Value, 3, new SendMessageDto { Content = "hi" })).Item1);
            Assert.Equal(SendFollowResult.Blocked, await new FollowService(c).SendFollowRequestAsync(1, 3));
            Assert.Null(await new PostService(c).GetPostByIdAsync(11, 1));        // alice can't see pub's post
            Assert.Null(await users.GetUserByIdAsync(3, 1));                      // pub looks gone to alice
            Assert.True((await users.GetUserByIdAsync(1, 3))!.BlockedByYou);      // pub sees "you blocked"
            Assert.Empty(await users.SearchUsersAsync("pub", 1));

            Assert.True(await users.UnblockAsync(3, 1));
            Assert.Equal(StartConversationResult.Success, (await Chats(c).StartConversationAsync(1, 3)).Result);
        }

        [Fact]
        public async Task Blocking_YourselfOrSomeoneMissing_IsRefused()
        {
            using var c = await SeedAsync();
            Assert.Equal(BlockResult.CannotBlockSelf, await new UserService(c).BlockAsync(1, 1));
            Assert.Equal(BlockResult.UserNotFound, await new UserService(c).BlockAsync(1, 999));
        }

        // ---------- Missing users / yourself (S-4) ----------

        [Fact]
        public async Task FollowingOrMessaging_MissingUsersOrYourself_IsRefused()
        {
            using var c = await SeedAsync();
            Assert.Equal(SendFollowResult.UserNotFound, await new FollowService(c).SendFollowRequestAsync(1, 999));
            Assert.Equal(StartConversationResult.UserNotFound, (await Chats(c).StartConversationAsync(1, 999)).Result);
            Assert.Equal(StartConversationResult.CannotMessageSelf, (await Chats(c).StartConversationAsync(1, 1)).Result);
        }

        // ---------- Image addresses (S-3) ----------

        private static ImageUrlPolicy Images(params (string, string?)[] settings) =>
            new(new ConfigurationBuilder().AddInMemoryCollection(settings.Select(s => new KeyValuePair<string, string?>(s.Item1, s.Item2))).Build());

        [Theory]
        [InlineData("https://res.cloudinary.com/mycloud/image/upload/v1/a.jpg", true)]
        [InlineData(null, true)]
        [InlineData("https://res.cloudinary.com/othercloud/image/upload/a.jpg", false)]
        [InlineData("https://res.cloudinary.com/mycloud.evil.example/a.jpg", false)]
        [InlineData("https://evil-tracker.example/pixel.gif", false)]
        [InlineData("javascript:alert(1)", false)]
        public void ImageUrlPolicy_OnlyAllowsYourOwnCloudinary(string? url, bool allowed)
        {
            Assert.Equal(allowed, Images(("Cloudinary:CloudName", "mycloud")).IsAllowed(url));
        }

        [Fact]
        public async Task ProfilePhoto_FromAnotherSite_IsRefused_ButKeepingTheCurrentOneIsFine()
        {
            using var c = await SeedAsync();
            (await c.Users.FindAsync(1))!.ProfilePic = "https://lh3.googleusercontent.com/a/photo"; // e.g. from Google sign-in
            await c.SaveChangesAsync();
            var users = new UserService(c, Images(("Cloudinary:CloudName", "mycloud")));

            Assert.Equal(UpdateProfileResult.ImageNotAllowed,
                (await users.UpdateProfileAsync(1, new UpdateProfileDto { ProfilePic = "https://evil-tracker.example/p.gif" })).Result);
            Assert.Equal(UpdateProfileResult.Success,
                (await users.UpdateProfileAsync(1, new UpdateProfileDto { Bio = "hi", ProfilePic = "https://lh3.googleusercontent.com/a/photo" })).Result);
        }
    }
}
