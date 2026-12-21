type Props = {
  classes?: string[];
};

export function IconLock(props: Props) {
  let cls = "icon icon-lock";
  if (props.classes) cls += " " + props.classes.join(" ");

  return (
    <svg
      viewBox="0 0 24 24"
      className={cls}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
