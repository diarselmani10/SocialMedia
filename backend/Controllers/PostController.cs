using backend.DTOs;
using backend.Helpers;
using backend.Interfaces;
using backend.Services;
using CloudinaryDotNet;
using CloudinaryDotNet.Actions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using backend.Security;

namespace backend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class PostController : ControllerBase
    {
        private readonly IPostService _postService;

        public PostController(IPostService postService)
        {
            _postService = postService;
        }

        [HttpPost]
        [EnableRateLimiting(RateLimitPolicies.Posting)]
        public async Task<IActionResult> CreatePost([FromBody] PostDto dto, [FromServices] IImageUrlPolicy images)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            if (!images.IsAllowed(dto.ImageUrl))
                return BadRequest("Use the photo button to add a picture; links to other websites aren't allowed.");

            var result = await _postService.CreatePostAsync(userId.Value, dto);
            if (result == null) return Unauthorized("User not found");

            return Ok(result);
        }

        [HttpGet]
        public async Task<IActionResult> GetPosts([FromQuery] int? beforeId, [FromQuery] int limit = PostService.DefaultPageSize)
        {
            int? currentUserId = User.GetCurrentUserId();
            if (currentUserId == null) return Unauthorized("Invalid user ID in token");

            var posts = await _postService.GetFeedAsync(currentUserId.Value, beforeId, limit);
            return Ok(posts);
        }

        [HttpGet("explore")]
        public async Task<IActionResult> GetExplore([FromQuery] int? beforeId, [FromQuery] int limit = PostService.DefaultPageSize)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            return Ok(await _postService.GetExploreAsync(userId.Value, beforeId, limit));
        }

        [HttpGet("moments")]
        public async Task<IActionResult> GetMoments()
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            return Ok(await _postService.GetMomentsAsync(userId.Value));
        }

        [HttpGet("trending")]
        public async Task<IActionResult> GetTrendingTags([FromQuery] int limit = 8)
        {
            return Ok(await _postService.GetTrendingTagsAsync(limit));
        }

        [HttpGet("tag/{tag}")]
        public async Task<IActionResult> GetPostsByTag(string tag, [FromQuery] int? beforeId, [FromQuery] int limit = PostService.DefaultPageSize)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            if (!Hashtags.IsValid(tag.TrimStart('#')))
                return BadRequest("Invalid hashtag");

            return Ok(await _postService.GetPostsByTagAsync(tag, userId.Value, beforeId, limit));
        }

        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetPost(int id)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            var post = await _postService.GetPostByIdAsync(id, userId.Value);
            return post == null ? NotFound("Post not found") : Ok(post);
        }

        [HttpGet("user/{id}")]
        public async Task<IActionResult> GetPostsByUser(int id, [FromQuery] int? beforeId, [FromQuery] int limit = PostService.DefaultPageSize, [FromQuery] bool media = false)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            var posts = await _postService.GetPostsByUserAsync(id, userId.Value, beforeId, limit, media);
            return Ok(posts);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletePost(int id)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            var result = await _postService.DeletePostAsync(id, userId.Value);
            if (result == null) return NotFound("Post not found");
            if (result == false) return Forbid();

            return NoContent();
        }

        [HttpPatch("{id}")]
        public async Task<IActionResult> UpdatePost(int id, [FromBody] PostDto dto, [FromServices] IImageUrlPolicy images)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized("Invalid user ID in token");

            if (!images.IsAllowed(dto.ImageUrl))
                return BadRequest("Use the photo button to add a picture; links to other websites aren't allowed.");

            var (result, updatedPost) = await _postService.UpdatePostAsync(id, userId.Value, dto);

            return result switch
            {
                UpdatePostResult.NotFound => NotFound("Post not found"),
                UpdatePostResult.Forbidden => Forbid(),
                UpdatePostResult.Success => Ok(updatedPost),
                _ => StatusCode(500)
            };
        }

        private const long MaxUploadBytes = 5 * 1024 * 1024; // 5 MB
        private static readonly HashSet<string> AllowedImageTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            "image/jpeg", "image/png", "image/gif", "image/webp"
        };
        private static readonly HashSet<string> AllowedImageExtensions = new(StringComparer.OrdinalIgnoreCase)
        {
            ".jpg", ".jpeg", ".png", ".gif", ".webp"
        };

        [HttpPost("upload")]
        [EnableRateLimiting(RateLimitPolicies.Posting)]
        [RequestSizeLimit(MaxUploadBytes + 64 * 1024)] // small allowance for multipart overhead
        public async Task<IActionResult> UploadImage(IFormFile file, [FromServices] Cloudinary cloudinary)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file provided");

            if (file.Length > MaxUploadBytes)
                return BadRequest("File is too large (max 5 MB)");

            var extension = Path.GetExtension(file.FileName);
            if (!AllowedImageTypes.Contains(file.ContentType) || !AllowedImageExtensions.Contains(extension))
                return BadRequest("Only JPEG, PNG, GIF and WebP images are allowed");

            // Check the actual bytes, not just the name and declared type.
            await using (var header = file.OpenReadStream())
            {
                if (!await ImageSignature.IsSupportedImageAsync(header))
                    return BadRequest("That file isn't a valid JPEG, PNG, GIF or WebP image");
            }

            using var stream = file.OpenReadStream();
            var uploadParams = new ImageUploadParams
            {
                File = new FileDescription(file.FileName, stream),
                Folder = "odinbook"
            };

            var result = await cloudinary.UploadAsync(uploadParams);
            if (result.Error != null || result.SecureUrl == null)
                return BadRequest("Image upload failed");

            return Ok(new { url = result.SecureUrl.ToString() });
        }
    }
}