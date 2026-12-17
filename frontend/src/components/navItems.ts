import {
  Bell,
  Compass,
  Home,
  MessageCircle,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  badge?: "notifications";
}

const HOME: NavItem = { label: "Home", path: "/", icon: Home };
const EXPLORE: NavItem = { label: "Explore", path: "/explore", icon: Compass };
const MESSAGES: NavItem = {
  label: "Messages",
  path: "/messages",
  icon: MessageCircle,
};
const ACTIVITY: NavItem = {
  label: "Activity",
  path: "/notifications",
  icon: Bell,
  badge: "notifications",
};

/** Phone tab bar. */
export const NAV_ITEMS: NavItem[] = [
  HOME,
  EXPLORE,
  ACTIVITY,
  MESSAGES,
  { label: "Profile", path: "/myprofile", icon: UserRound },
];

/** Desktop top bar (profile lives in the account menu). */
export const BAR_ITEMS: NavItem[] = [HOME, EXPLORE, MESSAGES, ACTIVITY];
