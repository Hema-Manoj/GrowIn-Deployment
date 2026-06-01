export default function Sidebar() {
  return (
    <div className="w-64 h-screen bg-[#0B5D52] text-[#F4F7F6] p-6">

      <h2 className="text-3xl font-bold mb-12">
        GrowIn
      </h2>

      <ul className="space-y-8 text-lg">

        <li className="hover:text-[#5EEAD4] cursor-pointer transition">
          Discover
        </li>

        <li className="hover:text-[#5EEAD4] cursor-pointer transition">
          Threads
        </li>

        <li className="hover:text-[#5EEAD4] cursor-pointer transition">
          Leaderboard
        </li>

        <li className="hover:text-[#5EEAD4] cursor-pointer transition">
          Bookmarks
        </li>

      </ul>

    </div>
  )
}