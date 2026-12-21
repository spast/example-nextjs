type Props = {
  change: string;
};

export function BoardCredit({ change }: Props) {
  return (
    <p className="pedal-caption pedal-license">
      Platine von Cleveland Music Co.,{" "}
      <a
        href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"
        target="_blank"
        rel="noreferrer"
      >
        CC BY-SA 4.0
      </a>
      , {change}.
    </p>
  );
}
