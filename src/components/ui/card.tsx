import * as React from "react";
import { Slot } from "@radix-ui/react-slot";

import { cn } from "@/lib/utils";

/**
 * Card: the ONE surface component of the design system (PD-11).
 *
 * Every card, panel, KPI strip and tile on the desktop is a Card. Its look comes only from the
 * tokens in `src/styles.css` §Design tokens (`--radius-card`, `--radius-inset`, `--card-border`,
 * `--card-shadow`, `--space-*`). Do not give a card its own radius, border, shadow or padding.
 *
 * - `variant="surface"` (default): a card on the page background. 24px radius, 1px border, card shadow, 16px padding.
 * - `variant="inset"`: a tile inside a card (table, wing group, AI check, filter box). 16px radius, 1px border, no shadow.
 * - `padding="none"`: the card has its own header/body/table sections, which use the same 16px.
 * - `padding="sm"`: 8px, only for compact stat tiles.
 * - `padding="lg"`: 32px, only for the hero banner.
 * - `tone="media"`: photo or dark surface; keeps radius and shadow, hides the light border rim.
 * - `tone="glass"`: a panel floating over a live picture (the 3D map): translucent white with a blur, so the picture
 *   stays visible behind it. Same radius, border width and padding; only the fill and rim come from `--glass-*`.
 * - `asChild`: render as the child element (section, article, button, li) instead of a div.
 */
export type CardVariant = "surface" | "inset";
export type CardPadding = "md" | "sm" | "lg" | "none";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  tone?: "default" | "media" | "glass";
  asChild?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "surface", padding = "md", tone = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "div";
    return (
      <Comp
        ref={ref}
        className={cn("ds-card", variant === "inset" && "ds-card-inset", className)}
        data-pad={padding === "md" ? undefined : padding}
        data-tone={tone === "default" ? undefined : tone}
        {...props}
      />
    );
  },
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn("ds-card-header", className)} {...props} />,
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => <h2 ref={ref} className={cn("ds-card-title", className)} {...props} />,
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => <p ref={ref} className={cn("ds-card-description", className)} {...props} />,
);
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn("ds-card-body", className)} {...props} />,
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn("ds-card-footer", className)} {...props} />,
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
