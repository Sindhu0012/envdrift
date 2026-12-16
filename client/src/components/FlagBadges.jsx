export default function FlagBadges({ flags }) {
  return (
    <span className="flags">
      {flags.empty && <span className="badge badge-grey">empty</span>}
      {flags.weak && <span className="badge badge-yellow">weak secret</span>}
      {flags.localhost && <span className="badge badge-red">localhost</span>}
      {!flags.empty && !flags.weak && !flags.localhost && <span className="badge badge-green">ok</span>}
    </span>
  );
}
