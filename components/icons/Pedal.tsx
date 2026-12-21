type Props = {
  classes?: string[];
};

export function IconPedal(props: Props) {
  let cls = "icon icon-pedal";
  if (props.classes) cls += " " + props.classes.join(" ");

  return (
    <svg
      viewBox="0 0 24 24"
      className={cls}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <circle cx="12" cy="9" r="2.5" />
      <circle cx="12" cy="17" r="1.5" />
    </svg>
  );
}
