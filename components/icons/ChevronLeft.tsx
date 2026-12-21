type Props = {
  classes?: string[];
};

export function IconChevronLeft(props: Props) {
  let cls = "icon icon-chevron-left";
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
      strokeWidth="2"
    >
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}
