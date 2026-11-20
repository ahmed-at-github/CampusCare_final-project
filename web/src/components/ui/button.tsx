import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" };

export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonProps) {
  const variantClass = variant === "primary" ? "primary-button" : variant === "secondary" ? "secondary-button" : "icon-button";
  return <button type={type} className={`${variantClass} ${className}`.trim()} {...props} />;
}
