import { Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import api from "../Api";
import Page from "../components/Page";
import { useAuth } from "../context/useAuth";
import type { UserProfile } from "../types/UserProfile";

/** /u/:username — where @mentions link to. Looks the user up and opens their profile. */
export default function MentionRedirect() {
  const { username = "" } = useParams<{ username: string }>();
  const { user } = useAuth();
  const { data, isLoading } = useQuery<UserProfile>({
    queryKey: ["userByName", username.toLowerCase()],
    queryFn: async () =>
      (await api.get(`/user/by-username/${encodeURIComponent(username)}`)).data,
    retry: false,
  });

  if (data) {
    const own = data.id === Number(user?.userId);
    return <Navigate to={own ? "/myprofile" : `/user/${data.id}`} replace />;
  }

  return (
    <Page title={`@${username}`} back>
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={26} className="animate-spin text-primary" />
        </div>
      ) : (
        <div className="px-6 py-16 text-center">
          <h2 className="text-xl font-bold">No one goes by @{username}</h2>
          <p className="mt-2 text-steel">
            Check the spelling, or search for someone else.
          </p>
        </div>
      )}
    </Page>
  );
}
