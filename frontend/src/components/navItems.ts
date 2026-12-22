import {
  Bell,
  Compass,
  Home,
  MessageSquare,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  /** Which unread count (from useNavCounts) to show on it. */
  badge?: "activity" | "messages";
}

const HOME: NavItem = { label: "Home", path: "/", icon: Home };
const EXPLORE: NavItem = { label: "Explore", path: "/explore", icon: Compass };
const MESSAGES: NavItem = {
  label: "Messages",
  path: "/messages",
  icon: MessageSquare,
  badge: "messages",
};
const ACTIVITY: NavItem = {
  label: "Activity",
  path: "/notifications",
  icon: Bell,
  badge: "activity",
};

/** Sidebar, tablet and desktop. */
export const NAV_ITEMS: NavItem[] = [
  HOME,
  EXPLORE,
  MESSAGES,
  ACTIVITY,
  { label: "Profile", path: "/myprofile", icon: UserRound },
];

/** Phone tab bar, either side of the new post button (profile is in the header). */
export const TABS_LEFT: NavItem[] = [HOME, EXPLORE];
export const TABS_RIGHT: NavItem[] = [MESSAGES, ACTIVITY];
