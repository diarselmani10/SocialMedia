export interface User {
  userId: number;
  username: string;
  email: string;
}
export interface DecodedToken {
  userId: number;
  username: string;
  email: string;
  exp: number;
}
export interface AuthContextType {
  user: User | null;
  login: (token: string) => void;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  loading: boolean;
}
