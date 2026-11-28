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
import Login from "./pages/Login";
import Register from "./pages/Register";
import Explore from "./pages/Explore";
import Notifications from "./pages/Notifications";
import Messages from "./pages/Messages";
import ProfilePage from "./pages/ProfilePage";
import PostDetail from "./pages/PostDetail";
import TagPage from "./pages/TagPage";
import Connections from "./pages/Connections";
import MentionRedirect from "./pages/MentionRedirect";
import NotFound from "./pages/NotFound";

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

            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Routes>
        </Router>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
