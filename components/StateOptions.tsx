import { INDIAN_STATES, OUTSIDE_INDIA } from "@/lib/places";

/** The <option>s for a State dropdown. */
export default function StateOptions() {
  return (
    <>
      <option value="" className="text-gray-900">
        Choose your state
      </option>
      {[
        { label: "India", places: INDIAN_STATES },
        { label: "Outside India", places: OUTSIDE_INDIA },
      ].map((group) => (
        <optgroup key={group.label} label={group.label} className="text-gray-900">
          {group.places.map((p) => (
            <option key={p} value={p} className="text-gray-900">
              {p}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
