using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Models;
using backend.Services;
using Microsoft.EntityFrameworkCore;

namespace backend.Tests.Services
{
    /// <summary>
    /// Discover feed, single posts, hashtags, trending, media filter, mentions and
    /// richer notifications.
    /// </summary>
    public class SocialFeaturesTests
    {
        private static AppDbContext CreateContext()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .Options;
            return new AppDbContext(options);
        }

        private static async Task<AppDbContext> SeedUsersAsync(params string[] usernames)
        {
            var context = CreateContext();
            for (int i = 0; i < usernames.Length; i++)
                context.Users.Add(new User { Id = i + 1, Username = usernames[i], Email = $"{usernames[i]}@t.com", CreatedAt = DateTime.UtcNow });
            await context.SaveChangesAsync();
            return context;
        }

        private static Post NewPost(int id, int userId, string content, int minutesAgo = 0, string? imageUrl = null) =>
            new() { Id = id, UserId = userId, Content = content, ImageUrl = imageUrl, CreatedAt = DateTime.UtcNow.AddMinutes(-minutesAgo) };

        // ---------- Hashtags helper ----------

        [Theory]
        [InlineData("Loving #summer and #Dogs_2026!", new[] { "summer", "Dogs_2026" })]
        [InlineData("#café vibes", new[] { "café" })]
        [InlineData("we're #1 and email@x#tag", new string[0])]    // no letter / preceded by a word char
        [InlineData("#Summer again #summer", new[] { "Summer" })]   // distinct, case-insensitive
        public void Hashtags_Extract_FollowsTheRules(string content, string[] expected)
        {
            Assert.Equal(expected, Hashtags.Extract(content));
        }

        [Fact]
        public void Hashtags_ContainsTag_MatchesWholeTagOnly()
        {
            Assert.True(Hashtags.ContainsTag("I love #Cats", "cats"));
            Assert.False(Hashtags.ContainsTag("I love #cats", "cat"));
        }

        // ---------- Discover feed ----------

        [Fact]
        public async Task GetExploreAsync_IncludesPostsFromPeopleYouDontFollow()
        {
            using var context = await SeedUsersAsync("alice", "bob");
            context.Posts.Add(NewPost(1, 2, "bob's post"));
            await context.SaveChangesAsync();

            var service = new PostService(context);

            Assert.Empty(await service.GetFeedAsync(currentUserId: 1));
            var explore = await service.GetExploreAsync(currentUserId: 1);
            Assert.Single(explore);
            Assert.Equal("bob", explore[0].Username);
        }

        [Fact]
        public async Task ListEndpoints_SendCommentCountsButNotCommentBodies()
        {
            using var context = await SeedUsersAsync("alice", "bob");
            context.Posts.Add(NewPost(1, 1, "hello"));
            context.Comments.Add(new Comment { Id = 1, PostId = 1, UserId = 2, Content = "hi!", CreatedAt = DateTime.UtcNow });
            context.Comments.Add(new Comment { Id = 2, PostId = 1, UserId = 1, Content = "hey", CreatedAt = DateTime.UtcNow });
            await context.SaveChangesAsync();

            var feed = await new PostService(context).GetFeedAsync(currentUserId: 1);

            Assert.Equal(2, feed[0].CommentsCount);
            Assert.Empty(feed[0].Comments);
        }

        // ---------- Single post ----------

        [Fact]
        public async Task GetPostByIdAsync_ReturnsCommentsOldestFirst()
        {
            using var context = await SeedUsersAsync("alice", "bob");
            context.Posts.Add(NewPost(1, 1, "hello", minutesAgo: 30));
            context.Comments.Add(new Comment { Id = 1, PostId = 1, UserId = 2, Content = "second", CreatedAt = DateTime.UtcNow.AddMinutes(-5) });
            context.Comments.Add(new Comment { Id = 2, PostId = 1, UserId = 2, Content = "first", CreatedAt = DateTime.UtcNow.AddMinutes(-10) });
            context.Likes.Add(new Like { UserId = 2, PostId = 1, CreatedAt = DateTime.UtcNow });
            await context.SaveChangesAsync();

            var post = await new PostService(context).GetPostByIdAsync(postId: 1, currentUserId: 2);

            Assert.NotNull(post);
            Assert.Equal(new[] { "first", "second" }, post!.Comments.Select(c => c.Content));
            Assert.Equal(2, post.CommentsCount);
            Assert.Equal(1, post.LikesCount);
            Assert.True(post.IsLikedByCurrentUser);
        }

        [Fact]
        public async Task GetPostByIdAsync_UnknownPost_ReturnsNull()
        {
            using var context = await SeedUsersAsync("alice");
            Assert.Null(await new PostService(context).GetPostByIdAsync(postId: 99, currentUserId: 1));
        }

        // ---------- Media filter ----------

        [Fact]
        public async Task GetPostsByUserAsync_MediaOnly_ReturnsPostsWithImages()
        {
            using var context = await SeedUsersAsync("alice");
            context.Posts.Add(NewPost(1, 1, "text only", minutesAgo: 2));
            context.Posts.Add(NewPost(2, 1, "with photo", minutesAgo: 1, imageUrl: "https://img/2.png"));
            await context.SaveChangesAsync();

            var media = await new PostService(context).GetPostsByUserAsync(1, 1, mediaOnly: true);

            Assert.Equal(new[] { 2 }, media.Select(p => p.Id));
        }

        // ---------- Tag search ----------

        [Fact]
        public async Task GetPostsByTagAsync_IsCaseInsensitiveAndMatchesWholeTags()
        {
            using var context = await SeedUsersAsync("alice");
            context.Posts.Add(NewPost(1, 1, "Sunny day #Summer", minutesAgo: 3));
            context.Posts.Add(NewPost(2, 1, "#summertime is different", minutesAgo: 2));
            context.Posts.Add(NewPost(3, 1, "back to #summer", minutesAgo: 1));
            await context.SaveChangesAsync();

            var result = await new PostService(context).GetPostsByTagAsync("SUMMER", currentUserId: 1);

            Assert.Equal(new[] { 3, 1 }, result.Select(p => p.Id));
        }

        [Fact]
        public async Task GetPostsByTagAsync_PaginatesPastNonMatchingCandidates()
        {
            using var context = await SeedUsersAsync("alice");
            // 150 near-misses (#catsX) newer than 3 real matches, so the scan has to cross batches.
            for (int i = 1; i <= 150; i++)
                context.Posts.Add(NewPost(i, 1, $"#cats{i}", minutesAgo: i));
            for (int i = 151; i <= 153; i++)
                context.Posts.Add(NewPost(i, 1, "#cat", minutesAgo: i));
            await context.SaveChangesAsync();

            var service = new PostService(context);
            var page1 = await service.GetPostsByTagAsync("cat", 1, beforeId: null, limit: 2);
            var page2 = await service.GetPostsByTagAsync("cat", 1, beforeId: page1[^1].Id, limit: 2);

            Assert.Equal(new[] { 151, 152 }, page1.Select(p => p.Id));
            Assert.Equal(new[] { 153 }, page2.Select(p => p.Id));
        }

        [Fact]
        public async Task GetPostsByTagAsync_InvalidTag_ReturnsEmpty()
        {
            using var context = await SeedUsersAsync("alice");
            context.Posts.Add(NewPost(1, 1, "#ok"));
            await context.SaveChangesAsync();

            Assert.Empty(await new PostService(context).GetPostsByTagAsync("no spaces!", 1));
        }

        // ---------- Trending ----------

        [Fact]
        public async Task GetTrendingTagsAsync_RanksByPeopleThenPosts()
        {
            using var context = await SeedUsersAsync("alice", "bob", "carol");
            context.Posts.Add(NewPost(1, 1, "#Sunset #food"));
            context.Posts.Add(NewPost(2, 2, "#sunset again"));
            context.Posts.Add(NewPost(3, 3, "#Sunset!"));
            context.Posts.Add(NewPost(4, 1, "#food"));
            context.Posts.Add(NewPost(5, 1, "#food"));
            await context.SaveChangesAsync();

            var trending = await new PostService(context).GetTrendingTagsAsync();

            Assert.Equal("Sunset", trending[0].Tag);   // most common spelling
            Assert.Equal(3, trending[0].PeopleCount);
            Assert.Equal(3, trending[0].PostCount);
            Assert.Equal("food", trending[1].Tag);
            Assert.Equal(1, trending[1].PeopleCount);
            Assert.Equal(3, trending[1].PostCount);
        }

        [Fact]
        public async Task GetTrendingTagsAsync_BreaksTiesByMostRecentUse()
        {
            using var context = await SeedUsersAsync("alice");
            context.Posts.Add(NewPost(1, 1, "#apple", minutesAgo: 30));
            context.Posts.Add(NewPost(2, 1, "#zebra", minutesAgo: 1));
            await context.SaveChangesAsync();

            var trending = await new PostService(context).GetTrendingTagsAsync();

            Assert.Equal(new[] { "zebra", "apple" }, trending.Select(t => t.Tag));
        }

        // ---------- Moments ----------

        [Fact]
        public async Task GetMomentsAsync_ReturnsRecentPhotoAndShortTextFromYouAndPeopleYouFollow()
        {
            using var context = await SeedUsersAsync("alice", "bob", "carol");
            context.Follows.Add(new Follow { FollowerId = 1, FollowingId = 2, Status = FollowStatus.Accepted, CreatedAt = DateTime.UtcNow });
            context.Posts.Add(NewPost(1, 2, "bob photo", minutesAgo: 60, imageUrl: "https://img/1.png"));
            context.Posts.Add(NewPost(2, 2, "short text"));
            context.Posts.Add(NewPost(3, 2, new string('x', 300)));                       // too long
            context.Posts.Add(NewPost(4, 2, "old photo", minutesAgo: 60 * 49, imageUrl: "https://img/4.png")); // too old
            context.Posts.Add(NewPost(5, 3, "not followed", imageUrl: "https://img/5.png"));
            context.Posts.Add(NewPost(6, 1, "my own"));
            // Lots of newer posts by alice must not push bob's out (the QA bug).
            for (int i = 100; i < 130; i++) context.Posts.Add(NewPost(i, 1, new string('y', 300)));
            await context.SaveChangesAsync();

            var moments = await new PostService(context).GetMomentsAsync(currentUserId: 1);

            Assert.Equal(new[] { 1, 2, 6 }, moments.Select(p => p.Id).OrderBy(i => i));
        }

        // ---------- Upload check ----------

        [Theory]
        [InlineData(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 }, true)]                                   // JPEG
        [InlineData(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }, true)]           // PNG
        [InlineData(new byte[] { 0x47, 0x49, 0x46, 0x38, 0x39, 0x61 }, true)]                       // GIF89a
        [InlineData(new byte[] { 0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50 }, true)] // WebP
        [InlineData(new byte[] { 0x68, 0x65, 0x6C, 0x6C, 0x6F }, false)]                            // "hello"
        [InlineData(new byte[] { 0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45 }, false)] // WAV
        public void ImageSignature_RecognisesRealImagesOnly(byte[] header, bool expected)
        {
            Assert.Equal(expected, ImageSignature.IsSupportedImage(header));
        }

        // ---------- Mentions ----------

        [Fact]
        public async Task GetUserByUsernameAsync_IsCaseInsensitive()
        {
            using var context = await SeedUsersAsync("Alice", "bob");
            context.Follows.Add(new Follow { FollowerId = 1, FollowingId = 2, Status = FollowStatus.Accepted, CreatedAt = DateTime.UtcNow });
            await context.SaveChangesAsync();

            var service = new UserService(context);
            var alice = await service.GetUserByUsernameAsync("@alice", currentUserId: 2);

            Assert.NotNull(alice);
            Assert.Equal(1, alice!.Id);
            Assert.True(alice.FollowsYou);
            Assert.Null(await service.GetUserByUsernameAsync("nobody", currentUserId: 2));
        }

        // ---------- Notifications ----------

        [Fact]
        public async Task LikePostAsync_NotifiesOncePerLikerWithActorAndPost()
        {
            using var context = await SeedUsersAsync("alice", "bob");
            context.Posts.Add(NewPost(1, 1, "hello"));
            await context.SaveChangesAsync();

            var likes = new LikeService(context);
            await likes.LikePostAsync(postId: 1, userId: 2);
            await likes.UnlikePostAsync(postId: 1, userId: 2);
            await likes.LikePostAsync(postId: 1, userId: 2);

            var notification = Assert.Single(context.Notifications);
            Assert.Equal(1, notification.UserId);
            Assert.Equal(2, notification.ActorId);
            Assert.Equal(1, notification.PostId);
        }

        [Fact]
        public async Task GetNotificationsAsync_IncludesActorAndTrimmedPostPreview()
        {
            using var context = await SeedUsersAsync("alice", "bob");
            context.Posts.Add(NewPost(1, 1, new string('x', 300), imageUrl: "https://img/1.png"));
            context.Notifications.Add(new Notification { Id = 1, UserId = 1, ActorId = 2, PostId = 1, Type = "comment", Message = "bob commented on your post.", CreatedAt = DateTime.UtcNow });
            context.Notifications.Add(new Notification { Id = 2, UserId = 1, Type = "like", Message = "old style", CreatedAt = DateTime.UtcNow.AddDays(-1) });
            await context.SaveChangesAsync();

            var result = await new NotificationService(context).GetNotificationsAsync(userId: 1);

            Assert.Equal("bob", result[0].Actor!.Username);
            Assert.Equal(1, result[0].PostId);
            Assert.Equal("https://img/1.png", result[0].PostImageUrl);
            Assert.EndsWith("…", result[0].PostPreview);
            Assert.True(result[0].PostPreview!.Length <= 121);
            Assert.Null(result[1].Actor);   // created before actors were tracked
            Assert.Null(result[1].PostId);
        }
    }
}
