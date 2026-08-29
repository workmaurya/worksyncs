// User allowlist — strict credential matching
// Access granted ONLY to users in this list. All others -> "Invalid credentials, access denied"
//
// Role hierarchy: Head > Admin > Member
// - Head: full control (post, edit group info, pin, manage users, update login list, see all passwords)
// - Admin: post, edit group info, pin, add/remove users, see member passwords (NOT Head's)
// - Member: read-only group, react with emojis, DM Head+Admins only, no roster access

export type Role = "Head" | "Admin" | "Member";

export interface User {
  id: string;
  name: string;
  password: string;
  role: Role;
  bio: string;
  avatarUrl: string;
}

const avatar = (name: string) =>
  `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}&radius=20&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;

// Mutable array — Head/Admin can add/remove users at runtime.
// Changes are in-memory only (reset on server restart) until DB persistence is added.
let _users: User[] = [
  { id: "u-abhinav", name: "Abhinav", password: "7474", role: "Head", bio: "Group Head · Full control of the workspace.", avatarUrl: avatar("Abhinav") },
  { id: "u-vatsal", name: "Vatsal", password: "9305", role: "Admin", bio: "Admin · Manages group roster & media vault.", avatarUrl: avatar("Vatsal") },
  { id: "u-aadarsh", name: "Aadarsh", password: "8112", role: "Admin", bio: "Admin · Reviews member submissions.", avatarUrl: avatar("Aadarsh") },
  { id: "u-satven", name: "Satven", password: "9151", role: "Member", bio: "Member", avatarUrl: avatar("Satven") },
  { id: "u-rachit", name: "Rachit", password: "9792", role: "Member", bio: "Member", avatarUrl: avatar("Rachit") },
  { id: "u-ayush", name: "Ayush", password: "6387", role: "Member", bio: "Member", avatarUrl: avatar("Ayush") },
  { id: "u-virat", name: "Virat", password: "7390", role: "Member", bio: "Member", avatarUrl: avatar("Virat") },
  { id: "u-arnav-yadav", name: "Arnav Yadav", password: "9250", role: "Member", bio: "Member", avatarUrl: avatar("Arnav Yadav") },
  { id: "u-divyansh", name: "Divyansh", password: "9654", role: "Member", bio: "Member", avatarUrl: avatar("Divyansh") },
  { id: "u-ojasv", name: "Ojasv", password: "8953", role: "Member", bio: "Member", avatarUrl: avatar("Ojasv") },
  { id: "u-paras", name: "Paras", password: "9695", role: "Member", bio: "Member", avatarUrl: avatar("Paras") },
  { id: "u-prateek", name: "Prateek", password: "7392", role: "Member", bio: "Member", avatarUrl: avatar("Prateek") },
  { id: "u-riya", name: "Riya", password: "7007", role: "Member", bio: "Member", avatarUrl: avatar("Riya") },
  { id: "u-aadya", name: "Aadya", password: "1511", role: "Member", bio: "Member", avatarUrl: avatar("Aadya") },
  { id: "u-divyanshi", name: "Divyanshi", password: "7374", role: "Member", bio: "Member", avatarUrl: avatar("Divyanshi") },
];

// Expose as a getter so components always see the latest array.
export const USERS: User[] = _users;

export function addUser(name: string, password: string, role: Role): User {
  const id = "u-" + name.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now().toString(36).slice(-4);
  const user: User = { id, name, password, role, bio: role, avatarUrl: avatar(name) };
  _users.push(user);
  return user;
}

export function removeUser(id: string): boolean {
  const idx = _users.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  // Don't allow removing the Head
  if (_users[idx].role === "Head") return false;
  _users.splice(idx, 1);
  return true;
}

export function authenticate(name: string, password: string): User | null {
  const trimmed = name.trim();
  const user = _users.find(
    (u) => u.name.toLowerCase() === trimmed.toLowerCase() && u.password === password
  );
  return user ?? null;
}

export function getUserById(id: string): User | undefined {
  return _users.find((u) => u.id === id);
}

// Recompute these as getters so they always reflect the latest _users array.
// Components that import ADMINS/HEAD/MEMBERS should call getAdmins() etc. instead
// if they need the live list after add/remove operations.
export function getAdmins(): User[] {
  return _users.filter((u) => u.role === "Admin" || u.role === "Head");
}
export function getHead(): User[] {
  return _users.filter((u) => u.role === "Head");
}
export function getMembers(): User[] {
  return _users.filter((u) => u.role === "Member");
}

// Keep these for backwards compat (evaluated at import time).
export const ADMINS = getAdmins();
export const HEAD = getHead();
export const MEMBERS = getMembers();

export function isAdminOrHead(role: Role): boolean {
  return role === "Admin" || role === "Head";
}

export function canSeePassword(viewerRole: Role, targetRole: Role): boolean {
  if (viewerRole === "Head") return true;
  if (viewerRole === "Admin") return targetRole === "Member";
  return false;
}

export function canViewRoster(role: Role): boolean {
  return role === "Head" || role === "Admin";
}

export function canManageUsers(role: Role): boolean {
  return role === "Head" || role === "Admin";
}

export function canEditLoginList(role: Role): boolean {
  return role === "Head";
}
