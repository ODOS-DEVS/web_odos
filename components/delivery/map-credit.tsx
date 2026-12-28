/** The map's source, which has to stay on it. */
export function MapCredit() {
  return (
    <p className="absolute right-0 bottom-0 rounded-tl-md bg-surface/85 px-2 py-1 text-[11px] leading-tight text-muted [&_a]:underline-offset-2 [&_a:hover]:underline">
      <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>{" "}
      <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">© OpenMapTiles</a>,{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
    </p>
  );
}
