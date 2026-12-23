// Number of registered students per state, for the dashboard graph.
import { currentAdmin } from "@/lib/activity-log";
import { getPool } from "@/lib/db";
import { cleanState } from "@/lib/places";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  if (!(await currentAdmin(request))) return NextResponse.json({ success: false, error: "Admin login required" }, { status: 401 });
  try {
    const [rows] = (await getPool().query(`SELECT state, COUNT(*) AS n FROM students GROUP BY state`)) as any[];
    const counts = new Map<string, number>();
    let notGiven = 0;
    for (const r of rows as { state: string | null; n: number }[]) {
      const state = cleanState(r.state);
      if (state) counts.set(state, (counts.get(state) ?? 0) + Number(r.n));
      else notGiven += Number(r.n);
    }
    const states = [...counts].map(([state, count]) => ({ state, count })).sort((a, b) => b.count - a.count || a.state.localeCompare(b.state));
    return NextResponse.json({ success: true, states, notGiven, total: states.reduce((n, s) => n + s.count, notGiven) });
  } catch (error) {
    console.error("States stats error:", error);
    return NextResponse.json({ success: false, error: "Failed to load states" }, { status: 500 });
  }
}
