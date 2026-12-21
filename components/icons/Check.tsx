type Props = {
  classes?: string[];
};

export function IconCheck(props: Props) {
  let cls = "icon icon-check";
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
      strokeWidth="2.6"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}
