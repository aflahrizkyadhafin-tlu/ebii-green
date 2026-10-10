export type UserRole = "admin" | "petambak" | "tamu";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  phoneNumber: string;
  role: UserRole;
  status: "Aktif" | "Nonaktif";
  pondId: string | null;
  pondName: string | null;
  joinDate: string;
  partnerId?: string | null;
  deletedAt?: string;
}

export const MOCK_USERS: AppUser[] = [
  {
    id: "user-001",
    name: "Dr. Yudha Islami Sulistya",
    email: "yudhaislami@telkomuniversity.ac.id",
    phoneNumber: "081234560001",
    role: "admin",
    status: "Aktif",
    pondId: null,
    pondName: null,
    joinDate: "2025-01-10",
  },
  {
    id: "user-002",
    name: "Budi Santoso",
    email: "budi.santoso@petambak.id",
    phoneNumber: "081234560002",
    role: "petambak",
    status: "Aktif",
    pondId: "pond-001",
    pondName: "Tambak Sekuro A",
    joinDate: "2025-03-15",
  },
  {
    id: "user-003",
    name: "Siti Rahayu",
    email: "siti.rahayu@petambak.id",
    phoneNumber: "081234560003",
    role: "petambak",
    status: "Aktif",
    pondId: "pond-002",
    pondName: "Tambak Sekuro B",
    joinDate: "2025-04-02",
  },
  {
    id: "user-004",
    name: "Ahmad Fauzi",
    email: "ahmad.fauzi@petambak.id",
    phoneNumber: "081234560004",
    role: "petambak",
    status: "Aktif",
    pondId: "pond-003",
    pondName: "Tambak Sekuro C",
    joinDate: "2025-04-20",
  },
  {
    id: "user-005",
    name: "Ratna Dewi",
    email: "ratna.d@petambak.id",
    phoneNumber: "081234560005",
    role: "petambak",
    status: "Nonaktif",
    pondId: null,
    pondName: null,
    joinDate: "2025-02-28",
  },
  {
    id: "user-006",
    name: "Tamu Visitor",
    email: "tamu@ebii.ac.id",
    phoneNumber: "-",
    role: "tamu",
    status: "Aktif",
    pondId: null,
    pondName: null,
    joinDate: "2026-01-01",
  },
];

export const USER_POND_MAP: Record<string, string> = {
  "user-002": "pond-001",
  "user-003": "pond-002",
  "user-004": "pond-003",
};
