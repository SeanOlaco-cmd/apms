import { Award, BookOpen, GraduationCap, Home, MapPin, User } from "lucide-react";
import { num } from "../lib/format";
import { SectionTitle, Tile, TileGrid } from "./ui";

const fixed = (v, digits = 2) => (v === null || v === undefined ? "—" : Number(v).toFixed(digits));

// Totals and averages of the students in a set of retention records (no names).
export default function RetentionProfile({ profile, title = "Student profile", subtitle }) {
  if (!profile || !profile.count) return null;
  return (
    <div>
      <SectionTitle icon={User} tone="blue" title={title}
        subtitle={subtitle ?? `Totals and averages of the ${num(profile.count)} students in these records.`} />
      <TileGrid min="9.5rem">
        <Tile small icon={Home} tone="green" label="Inside Tagaytay" value={num(profile.inside_tagaytay)} />
        <Tile small icon={MapPin} tone="orange" label="Outside Tagaytay" value={num(profile.outside_tagaytay)} />
        <Tile small icon={Award} tone="lavender" label="Scholars" value={num(profile.scholars)} note={`${num(profile.non_scholars)} non-scholars`} />
        <Tile small icon={User} tone="blue" label="Average Age" value={fixed(profile.average_age, 1)} />
        <Tile small icon={GraduationCap} tone="red" label="Average GWA" value={fixed(profile.average_gwa)} note="1.00 is the highest" />
        <Tile small icon={BookOpen} tone="teal" label="Avg. Curriculum Done"
          value={profile.average_curriculum == null ? "—" : `${fixed(profile.average_curriculum, 1)}%`} />
      </TileGrid>
    </div>
  );
}