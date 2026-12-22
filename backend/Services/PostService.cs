using backend.Data;
using backend.DTOs;
using backend.Helpers;
using backend.Interfaces;
using backend.Models;
using Microsoft.EntityFrameworkCore;
using System.Linq.Expressions;

namespace backend.Services
{
    public class PostService : IPostService
    {
        public const int DefaultPageSize = 20;
        public const int MaxPageSize = 50;

        private readonly AppDbContext _context;

        public PostService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<PostResponseDto?> CreatePostAsync(int userId, PostDto dto)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null) return null;

            var post = new Post
            {
                Content = dto.Content,
                ImageUrl = dto.ImageUrl,
                UserId = userId,
                CreatedAt = DateTime.UtcNow
            };

            _context.Posts.Add(post);
            await _context.SaveChangesAsync();

            return new PostResponseDto
            {
                Id = post.Id,
                Content = post.Content,
                ImageUrl = post.ImageUrl,
                CreatedAt = post.CreatedAt,
                UserId = post.UserId,
                Username = user.Username,
                ProfilePic = user.ProfilePic
            };
        }

        // Lists (feeds, profiles, tags): counts only, no comment bodies.
        private static Expression<Func<Post, PostResponseDto>> ToSummaryDto(int currentUserId) =>
            p => new PostResponseDto
            {
                Id = p.Id,
                Content = p.Content,
                ImageUrl = p.ImageUrl,
                CreatedAt = p.CreatedAt,
                UserId = p.UserId,
                Username = p.User.Username,
                ProfilePic = p.User.ProfilePic,
                LikesCount = p.Likes.Count,
                IsLikedByCurrentUser = p.Likes.Any(l => l.UserId == currentUserId),
                CommentsCount = p.Comments.Count
            };

        // A single post: also includes its comments, oldest first like a conversation.
        private static Expression<Func<Post, PostResponseDto>> ToDetailDto(int currentUserId) =>
            p => new PostResponseDto
            {
                Id = p.Id,
                Content = p.Content,
                ImageUrl = p.ImageUrl,
                CreatedAt = p.CreatedAt,
                UserId = p.UserId,
                Username = p.User.Username,
                ProfilePic = p.User.ProfilePic,
                LikesCount = p.Likes.Count,
                IsLikedByCurrentUser = p.Likes.Any(l => l.UserId == currentUserId),
                CommentsCount = p.Comments.Count,
                Comments = p.Comments
                    .OrderBy(c => c.CreatedAt)
                    .Select(c => new CommentResponseDto
                    {
                        Id = c.Id,
                        Content = c.Content,
                        CreatedAt = c.CreatedAt,
                        UserId = c.UserId,
                        Username = c.User.Username,
                        ProfilePic = c.User.ProfilePic
                    }).ToList()
            };

        /// <summary>Your own posts plus posts from people you follow.</summary>
        public async Task<List<PostResponseDto>> GetFeedAsync(int currentUserId, int? beforeId = null, int limit = DefaultPageSize)
        {
            var query = _context.Posts
                .AsNoTracking()
                .Where(p =>
                    _context.Follows.Any(f =>
                        f.FollowerId == currentUserId &&
                        f.FollowingId == p.UserId &&
                        f.Status == FollowStatus.Accepted)
                    || p.UserId == currentUserId);

            return await PageAsync(query, currentUserId, beforeId, limit);
        }

        public const int MomentsWindowHours = 48;
        public const int MomentsTextMaxLength = 220;
        public const int MomentsPerUser = 20;

        /// <summary>
        /// Posts for the moments row: yours and people you follow, from the last 48 hours,
        /// that have a photo or are short text. Independent of how far the feed is scrolled.
        /// </summary>
        public async Task<List<PostResponseDto>> GetMomentsAsync(int currentUserId)
        {
            var since = DateTime.UtcNow.AddHours(-MomentsWindowHours);
            var recent = _context.Posts
                .AsNoTracking()
                .Where(p => p.CreatedAt >= since)
                .Where(p => p.UserId == currentUserId ||
                            _context.Follows.Any(f =>
                                f.FollowerId == currentUserId &&
                                f.FollowingId == p.UserId &&
                                f.Status == FollowStatus.Accepted))
                .Where(p => (p.ImageUrl != null && p.ImageUrl != "") ||
                            (p.Content != "" && p.Content.Length <= MomentsTextMaxLength));

            // Cap per person, not overall, so a prolific poster can't push others out of the row.
            var candidates = await recent
                .OrderByDescending(p => p.CreatedAt)
                .ThenByDescending(p => p.Id)
                .Select(p => new { p.Id, p.UserId })
                .ToListAsync();
            var ids = candidates
                .GroupBy(p => p.UserId)
                .SelectMany(g => g.Take(MomentsPerUser))
                .Select(p => p.Id)
                .ToList();

            return await _context.Posts
                .AsNoTracking()
                .Where(p => ids.Contains(p.Id))
                .OrderByDescending(p => p.CreatedAt)
                .ThenByDescending(p => p.Id)
                .Select(ToSummaryDto(currentUserId))
                .ToListAsync();
        }

        /// <summary>Everyone's posts, newest first (the "Discover" tab).</summary>
        public async Task<List<PostResponseDto>> GetExploreAsync(int currentUserId, int? beforeId = null, int limit = DefaultPageSize)
        {
            return await PageAsync(_context.Posts.AsNoTracking().VisibleTo(_context, currentUserId), currentUserId, beforeId, limit);
        }

        public async Task<List<PostResponseDto>> GetPostsByUserAsync(int profileUserId, int currentUserId, int? beforeId = null, int limit = DefaultPageSize, bool mediaOnly = false)
        {
            var query = _context.Posts
                .AsNoTracking()
                .Where(p => p.UserId == profileUserId)
                .VisibleTo(_context, currentUserId);

            if (mediaOnly)
                query = query.Where(p => p.ImageUrl != null && p.ImageUrl != "");

            return await PageAsync(query, currentUserId, beforeId, limit);
        }

        public async Task<PostResponseDto?> GetPostByIdAsync(int postId, int currentUserId)
        {
            return await _context.Posts
                .AsNoTracking()
                .Where(p => p.Id == postId)
                .VisibleTo(_context, currentUserId)
                .Select(ToDetailDto(currentUserId))
                .FirstOrDefaultAsync();
        }

        /// <summary>
        /// Posts containing #tag (case-insensitive, whole tag only — #cat doesn't match #cats).
        /// The database narrows candidates with a substring match; the exact hashtag rule is
        /// applied in memory, scanning in batches until the page is full.
        /// </summary>
        public async Task<List<PostResponseDto>> GetPostsByTagAsync(string tag, int currentUserId, int? beforeId = null, int limit = DefaultPageSize)
        {
            limit = Math.Clamp(limit, 1, MaxPageSize);
            var normalized = tag.Trim().TrimStart('#');
            if (!Hashtags.IsValid(normalized)) return new List<PostResponseDto>();

            var needle = "#" + normalized.ToLowerInvariant();
            var candidates = _context.Posts
                .AsNoTracking()
                .VisibleTo(_context, currentUserId)
                .Where(p => p.Content.ToLower().Contains(needle));

            (int Id, DateTime CreatedAt)? cursor = null;
            if (beforeId.HasValue)
            {
                cursor = await GetCursorAsync(beforeId.Value);
                if (cursor == null) return new List<PostResponseDto>();
            }

            const int batchSize = 100;
            var matchedIds = new List<int>();
            while (matchedIds.Count < limit)
            {
                var batch = await After(candidates, cursor)
                    .OrderByDescending(p => p.CreatedAt)
                    .ThenByDescending(p => p.Id)
                    .Take(batchSize)
                    .Select(p => new { p.Id, p.CreatedAt, p.Content })
                    .ToListAsync();

                foreach (var p in batch)
                {
                    if (!Hashtags.ContainsTag(p.Content, normalized)) continue;
                    matchedIds.Add(p.Id);
                    if (matchedIds.Count == limit) break;
                }

                if (batch.Count < batchSize) break;
                cursor = (batch[^1].Id, batch[^1].CreatedAt);
            }

            if (matchedIds.Count == 0) return new List<PostResponseDto>();

            var posts = await _context.Posts
                .AsNoTracking()
                .Where(p => matchedIds.Contains(p.Id))
                .Select(ToSummaryDto(currentUserId))
                .ToListAsync();

            return posts
                .OrderByDescending(p => p.CreatedAt)
                .ThenByDescending(p => p.Id)
                .ToList();
        }

        /// <summary>
        /// Most-used hashtags in recent posts, ranked by how many different people used them.
        /// Looks at the last 7 days; if nobody used a hashtag lately, falls back to the latest posts.
        /// </summary>
        public async Task<List<TrendingTagDto>> GetTrendingTagsAsync(int limit = 8)
        {
            limit = Math.Clamp(limit, 1, 20);
            var since = DateTime.UtcNow.AddDays(-7);

            var recent = await _context.Posts
                .AsNoTracking()
                .Where(p => p.Content.Contains("#") && !p.User.IsPrivate)
                .OrderByDescending(p => p.CreatedAt)
                .Take(500)
                .Select(p => new { p.UserId, p.Content, p.CreatedAt })
                .ToListAsync();

            var window = recent.Where(p => p.CreatedAt >= since).ToList();
            if (window.Count == 0) window = recent;

            return window
                .SelectMany(p => Hashtags.Extract(p.Content).Select(tag => new { Tag = tag, p.UserId, p.CreatedAt }))
                .GroupBy(x => x.Tag.ToLowerInvariant())
                .Select(g => new
                {
                    // Show the spelling people used most, e.g. "DogsOfSocial" rather than "dogsofsocial".
                    Tag = g.GroupBy(x => x.Tag).OrderByDescending(v => v.Count()).ThenBy(v => v.Key, StringComparer.Ordinal).First().Key,
                    PostCount = g.Count(),
                    PeopleCount = g.Select(x => x.UserId).Distinct().Count(),
                    LastUsed = g.Max(x => x.CreatedAt)
                })
                .OrderByDescending(t => t.PeopleCount)
                .ThenByDescending(t => t.PostCount)
                .ThenByDescending(t => t.LastUsed) // ties: the most recently used tag first
                .Take(limit)
                .Select(t => new TrendingTagDto { Tag = t.Tag, PostCount = t.PostCount, PeopleCount = t.PeopleCount })
                .ToList();
        }

        private async Task<(int Id, DateTime CreatedAt)?> GetCursorAsync(int postId)
        {
            var cursor = await _context.Posts
                .AsNoTracking()
                .Where(p => p.Id == postId)
                .Select(p => new { p.Id, p.CreatedAt })
                .FirstOrDefaultAsync();
            return cursor == null ? null : (cursor.Id, cursor.CreatedAt);
        }

        // Posts that come after the cursor in (CreatedAt desc, Id desc) order.
        private static IQueryable<Post> After(IQueryable<Post> query, (int Id, DateTime CreatedAt)? cursor)
        {
            if (cursor == null) return query;
            var id = cursor.Value.Id;
            var createdAt = cursor.Value.CreatedAt;
            return query.Where(p => p.CreatedAt < createdAt || (p.CreatedAt == createdAt && p.Id < id));
        }

        // Keyset (cursor) pagination: newest first, ordered by (CreatedAt, Id).
        // `beforeId` is the id of the last post the client already has; we return
        // the posts that come after it. Unlike Skip/Take, new posts arriving at the
        // top don't shift pages and cause duplicates.
        private async Task<List<PostResponseDto>> PageAsync(IQueryable<Post> query, int currentUserId, int? beforeId, int limit)
        {
            limit = Math.Clamp(limit, 1, MaxPageSize);

            if (beforeId.HasValue)
            {
                var cursor = await GetCursorAsync(beforeId.Value);
                if (cursor == null) return new List<PostResponseDto>();
                query = After(query, cursor);
            }

            return await query
                .OrderByDescending(p => p.CreatedAt)
                .ThenByDescending(p => p.Id)
                .Take(limit)
                .Select(ToSummaryDto(currentUserId))
                .ToListAsync();
        }

        public async Task<bool?> DeletePostAsync(int postId, int userId)
        {
            var post = await _context.Posts.FindAsync(postId);
            if (post == null) return null;
            if (post.UserId != userId) return false;

            _context.Posts.Remove(post);
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<(UpdatePostResult Result, PostResponseDto? Post)> UpdatePostAsync(int postId, int userId, PostDto dto)
        {
            var post = await _context.Posts.FindAsync(postId);
            if (post == null) return (UpdatePostResult.NotFound, null);
            if (post.UserId != userId) return (UpdatePostResult.Forbidden, null);

            var user = await _context.Users.FindAsync(userId);

            post.Content = dto.Content;
            // The edit form only sends text — don't wipe an existing image.
            if (dto.ImageUrl != null) post.ImageUrl = dto.ImageUrl;
            await _context.SaveChangesAsync();

            return (UpdatePostResult.Success, new PostResponseDto
            {
                Id = post.Id,
                Content = post.Content,
                ImageUrl = post.ImageUrl,
                CreatedAt = post.CreatedAt,
                UserId = post.UserId,
                Username = user!.Username,
                ProfilePic = user.ProfilePic,
                LikesCount = await _context.Likes.CountAsync(l => l.PostId == post.Id),
                IsLikedByCurrentUser = await _context.Likes.AnyAsync(l => l.PostId == post.Id && l.UserId == userId),
                CommentsCount = await _context.Comments.CountAsync(c => c.PostId == post.Id)
            });
        }
    }
}
