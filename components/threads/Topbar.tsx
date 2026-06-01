export default function Topbar() {
  return (
    <div className="w-full bg-[#F4F7F6] border-b border-[#D1D5DB] px-8 py-5 flex items-center justify-between">

      <div>
        <input
          type="text"
          placeholder="Search career paths..."
          className="bg-white border border-[#D1D5DB] rounded-xl px-4 py-3 w-96 outline-none"
        />
      </div>

      <div className="flex items-center gap-5">

        <button className="text-2xl">
          🔔
        </button>

        <div className="w-11 h-11 rounded-full bg-[#0B5D52] text-white flex items-center justify-center font-bold">
          B
        </div>

      </div>

    </div>
  )
}