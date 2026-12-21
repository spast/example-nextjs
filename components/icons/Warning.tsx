type Props = {
  classes?: string[];
};

export function IconWarning(props: Props) {
  let cls = "icon icon-warning";
  if (props.classes) cls += " " + props.classes.join(" ");

  return (
    <svg
      viewBox="0 0 24 24"
      className={cls}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
    >
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v5M12 18v.5" />
    </svg>
  );
}
