import { lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import AuthProvider from "./context/AuthProvider";
import { ToastProvider } from "./context/ToastContext";
import ProtectedRoute from "./helpers/ProtectedRoutes";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import { pages } from "./routes";

const Explore = lazy(pages.explore);
const Notifications = lazy(pages.notifications);
const Messages = lazy(pages.messages);
const ProfilePage = lazy(pages.profile);
const PostDetail = lazy(pages.post);
const TagPage = lazy(pages.tag);
const Connections = lazy(pages.connections);
const MentionRedirect = lazy(pages.mention);
const NotFound = lazy(pages.notFound);
const Login = lazy(pages.login);
const Register = lazy(pages.register);

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Router>
          <Routes>
            {/* Everything inside the app frame requires being logged in */}
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Home />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/myprofile" element={<ProfilePage own />} />
              <Route path="/user/:id" element={<ProfilePage />} />
              <Route path="/u/:username" element={<MentionRedirect />} />
              <Route path="/post/:id" element={<PostDetail />} />
              <Route path="/tag/:tag" element={<TagPage />} />
              <Route
                path="/followers"
                element={<Connections kind="followers" />}
              />
              <Route
                path="/following"
                element={<Connections kind="following" />}
              />

              {/* Old addresses keep working */}
              <Route
                path="/addfriends"
                element={<Navigate to="/explore?tab=people" replace />}
              />
              <Route
                path="/followrequests"
                element={<Navigate to="/notifications?tab=requests" replace />}
              />

              <Route path="*" element={<NotFound />} />
            </Route>

            <Route
              path="/login"
              element={
                <Suspense fallback={null}>
                  <Login />
                </Suspense>
              }
            />
            <Route
              path="/register"
              element={
                <Suspense fallback={null}>
                  <Register />
                </Suspense>
              }
            />
          </Routes>
        </Router>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
