import { Link } from "react-router-dom";
import { Heart, MessageCircle } from "lucide-react";
import FeedEnd from "./FeedEnd";
import TextTile from "./TextTile";
import { usePostList } from "../hooks/usePostList";
import { optimizeCloudinaryUrl } from "../utils/cloudinary";

/** Everyone's posts as a photo mosaic; every few tiles one is shown large. */
export default function ExploreMosaic() {
  const list = usePostList(["explorePosts"], "/post/explore");

  if (list.isLoading)
    return (
      <div className="grid grid-cols-3 gap-1 p-1">
        {Array.from({ length: 9 }, (_, i) => (
          <div
            key={i}
            className="aspect-square animate-pulse bg-surface-soft"
          />
        ))}
      </div>
    );

  if (list.posts.length === 0)
    return (
      <p className="px-6 py-16 text-center text-steel">
        Nothing here yet. Be the first to post.
      </p>
    );

  return (
    <>
      <div className="[container-type:inline-size]">
        <div className="grid grid-flow-dense grid-cols-3 gap-1 [grid-auto-rows:calc((100cqw-8px)/3)]">
          {list.posts.map((p, i) => {
            const big = i % 10 === 2 || i % 10 === 5;
            return (
              <Link
                key={p.id}
                to={`/post/${p.id}`}
                aria-label={`Post by ${p.username}`}
                className={`group relative block overflow-hidden bg-surface-soft ${big ? "col-span-2 row-span-2" : ""}`}
              >
                {p.imageUrl ? (
                  <img
                    src={optimizeCloudinaryUrl(
                      p.imageUrl,
                      big ? 800 : 400,
                      big ? 800 : 400,
                    )}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full [&>div]:h-full">
                    <TextTile post={p} interactive={false} />
                  </div>
                )}
                <span className="absolute inset-0 hidden items-center justify-center gap-5 bg-black/35 text-sm font-bold text-white group-hover:flex">
                  <span className="flex items-center gap-1.5">
                    <Heart size={18} className="fill-white" /> {p.likesCount}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MessageCircle
                      size={18}
                      className="-scale-x-100 fill-white"
                    />{" "}
                    {p.commentsCount}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>
      <FeedEnd
        hasNextPage={!!list.hasNextPage}
        isFetchingNextPage={list.isFetchingNextPage}
        fetchNextPage={() => list.fetchNextPage()}
        isEmpty={false}
      />
    </>
  );
}
