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

export const NAV_ITEMS: NavItem[] = [
  { label: "Home", path: "/", icon: Home },
  { label: "Explore", path: "/explore", icon: Compass },
  {
    label: "Notifications",
    path: "/notifications",
    icon: Bell,
    badge: "notifications",
  },
  { label: "Messages", path: "/messages", icon: MessageCircle },
  { label: "Profile", path: "/myprofile", icon: UserRound },
];
