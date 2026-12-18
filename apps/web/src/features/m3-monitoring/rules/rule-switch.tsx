import styles from "./rules.module.css";
export function RuleSwitch({
  checked,
  disabled,
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={styles.switch}
      onClick={onChange}
    >
      {checked ? (
        <img src="/figma/m3-rules/switch-on.svg" width={52} height={28} alt="" />
      ) : (
        <span />
      )}
    </button>
  );
}
