type Props = {
  label: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
};

export default function DurationWheel({ label }: Props) {
  return <div>{label}</div>;
}
