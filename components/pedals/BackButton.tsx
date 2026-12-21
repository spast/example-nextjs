import { IconCancel } from "@/components/icons/Cancel";
import { IconChevronLeft } from "@/components/icons/ChevronLeft";

type Props = {
  children: React.ReactNode;
  icon?: "back" | "close";
  onClick: () => void;
};

export function BackButton({ children, icon = "back", onClick }: Props) {
  return (
    <button type="button" className="pedal-back" onClick={onClick}>
      {icon === "back" ? <IconChevronLeft /> : <IconCancel />}
      {children}
    </button>
  );
}
