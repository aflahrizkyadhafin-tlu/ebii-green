"use client";

import { useMemo, useState } from "react";
import { Users, Shield, User, Eye, Search, CheckCircle, XCircle } from "lucide-react";
import { MOCK_USERS } from "@/data/mockUsers";
import TablePagination from "@/components/TablePagination";
import { useManagedPonds } from "@/lib/pondRegistry";

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700 border-purple-200",
  petambak: "bg-teal-100 text-teal-700 border-teal-200",
  tamu: "bg-gray-100 text-gray-600 border-gray-200",
};

const ROLE_ICONS: Record<string, React.ReactNode> = {
  admin: <Shield className="w-3.5 h-3.5" />,
  petambak: <User className="w-3.5 h-3.5" />,
  tamu: <Eye className="w-3.5 h-3.5" />,
};

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  petambak: "Petambak",
  tamu: "Tamu",
};

const ACCESS_ROWS: [string, boolean, boolean, boolean][] = [
  ["Landing Page", true, true, true],
  ["Dashboard Tambak", true, true, false],
  ["Monitoring Sensor (semua tambak)", true, false, false],
  ["Monitoring Sensor (tambak sendiri)", true, true, false],
  ["Rekomendasi AI", true, true, false],
  ["Energi & Karbon", true, true, false],
  ["Kontrol Aerator", true, false, false],
  ["Manajemen Tambak", true, false, false],
  ["Manajemen User", true, false, false],
  ["Threshold Sensor (tambak sendiri)", true, true, false],
];

export default function UsersPage() {
  const ponds = useManagedPonds();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "petambak" | "tamu">("all");
  const [usersPage, setUsersPage] = useState(1);
  const [accessPage, setAccessPage] = useState(1);

  const usersWithPonds = useMemo(() => MOCK_USERS.map((user) => {
    const assignments = ponds.filter((pond) => pond.userId === user.id);
    return {
      ...user,
      pondName: assignments.length ? assignments.map((pond) => pond.name).join(", ") : null,
    };
  }), [ponds]);

  const filtered = usersWithPonds.filter((u) => {
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase())
      || u.email.toLowerCase().includes(search.toLowerCase())
      || u.phoneNumber.includes(search);
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchSearch && matchRole;
  });
  const usersPageSize = 4;
  const accessPageSize = 5;
  const activeUsersPage = Math.min(usersPage, Math.max(1, Math.ceil(filtered.length / usersPageSize)));
  const activeAccessPage = Math.min(accessPage, Math.max(1, Math.ceil(ACCESS_ROWS.length / accessPageSize)));
  const pagedUsers = filtered.slice((activeUsersPage - 1) * usersPageSize, activeUsersPage * usersPageSize);
  const pagedAccessRows = ACCESS_ROWS.slice((activeAccessPage - 1) * accessPageSize, activeAccessPage * accessPageSize);

  const stats = {
    total: usersWithPonds.length,
    admin: usersWithPonds.filter((u) => u.role === "admin").length,
    petambak: usersWithPonds.filter((u) => u.role === "petambak").length,
    aktif: usersWithPonds.filter((u) => u.status === "Aktif").length,
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Pengguna", value: stats.total, icon: <Users className="w-5 h-5" />, color: "bg-blue-50 text-blue-600" },
          { label: "Admin", value: stats.admin, icon: <Shield className="w-5 h-5" />, color: "bg-purple-50 text-purple-600" },
          { label: "Petambak", value: stats.petambak, icon: <User className="w-5 h-5" />, color: "bg-teal-50 text-teal-600" },
          { label: "Akun Aktif", value: stats.aktif, icon: <CheckCircle className="w-5 h-5" />, color: "bg-emerald-50 text-emerald-600" },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${card.color}`}>
              {card.icon}
            </div>
            <div className="text-2xl font-bold text-gray-800">{card.value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Search and filter */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-48">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setUsersPage(1);
            }}
            placeholder="Cari nama, email, atau nomor HP..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-300 focus:border-teal-400"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {(["all", "admin", "petambak", "tamu"] as const).map((r) => (
            <button
              key={r}
              onClick={() => {
                setRoleFilter(r);
                setUsersPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                roleFilter === r ? "bg-teal-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {r === "all" ? "Semua" : ROLE_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50 flex items-center gap-2">
          <Users className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm font-semibold text-gray-700">Daftar Pengguna ({filtered.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Nama</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Kontak Login</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Role</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Tambak</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-gray-500">Bergabung</th>
                <th className="text-center px-5 py-3 text-xs font-medium text-gray-500">Status</th>
              </tr>
            </thead>
            <tbody>
              {pagedUsers.map((user) => (
                <tr key={user.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        user.role === "admin" ? "bg-purple-100 text-purple-700" :
                        user.role === "petambak" ? "bg-teal-100 text-teal-700" :
                        "bg-gray-100 text-gray-600"
                      }`}>
                        {user.name.charAt(0)}
                      </div>
                      <span className="font-medium text-gray-800 text-sm">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-gray-500">
                    <p className="font-semibold text-gray-700">{user.phoneNumber}</p>
                    <p className="mt-0.5 text-[11px] text-gray-400">{user.email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${ROLE_COLORS[user.role]}`}>
                      {ROLE_ICONS[user.role]}
                      {ROLE_LABELS[user.role]}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-gray-500">
                    {user.pondName ?? <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-gray-400">
                    {new Date(user.joinDate).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                      user.status === "Aktif" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"
                    }`}>
                      {user.status === "Aktif"
                        ? <CheckCircle className="w-3 h-3" />
                        : <XCircle className="w-3 h-3" />
                      }
                      {user.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-gray-400">Tidak ada pengguna yang sesuai filter</div>
          )}
        </div>
        <TablePagination
          page={activeUsersPage}
          pageSize={usersPageSize}
          totalItems={filtered.length}
          onPageChange={setUsersPage}
        />
      </div>

      {/* Access matrix */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Matriks Hak Akses Role</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left py-2 text-gray-500 font-medium pr-6">Fitur / Halaman</th>
                <th className="text-center py-2 text-purple-600 font-semibold px-4">Admin</th>
                <th className="text-center py-2 text-teal-600 font-semibold px-4">Petambak</th>
                <th className="text-center py-2 text-gray-500 font-semibold px-4">Tamu</th>
              </tr>
            </thead>
            <tbody>
              {pagedAccessRows.map(([feature, admin, petambak, tamu]) => (
                <tr key={String(feature)} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-2.5 text-gray-700 pr-6">{String(feature)}</td>
                  {[admin, petambak, tamu].map((v, i) => (
                    <td key={i} className="py-2.5 text-center px-4">
                      {v
                        ? <CheckCircle className="w-4 h-4 text-emerald-500 mx-auto" />
                        : <XCircle className="w-4 h-4 text-gray-200 mx-auto" />
                      }
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={activeAccessPage}
          pageSize={accessPageSize}
          totalItems={ACCESS_ROWS.length}
          onPageChange={setAccessPage}
        />
      </div>
    </div>
  );
}
