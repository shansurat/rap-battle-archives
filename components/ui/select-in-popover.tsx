import * as React from "react";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem, SelectGroup, SelectLabel } from "./select";
import { Portal } from "@radix-ui/react-portal";

/**
 * SelectInPopover is a drop-in replacement for Select that allows specifying a custom container for the dropdown portal.
 * This is useful for rendering dropdowns inside popovers or modals, preventing focus/interaction issues.
 *
 * Usage: Pass a `container` prop (HTMLElement or null) to control where the dropdown is portaled.
 * If no container is provided, it falls back to the default document.body.
 */
export interface SelectInPopoverProps extends React.ComponentProps<typeof Select> {
  container?: HTMLElement | null;
}

export const SelectInPopover = React.forwardRef<
  React.ElementRef<typeof Select>,
  SelectInPopoverProps
>(({ container, children, ...props }, ref) => {
  return (
    <Select ref={ref} {...props}>
      {React.Children.map(children, (child) => {
        if (
          React.isValidElement(child) &&
          child.type === SelectContent &&
          container
        ) {
          // Wrap SelectContent in a custom Portal
          return (
            <Portal container={container}>{child}</Portal>
          );
        }
        return child;
      })}
    </Select>
  );
});

SelectInPopover.displayName = "SelectInPopover";

export { SelectTrigger, SelectValue, SelectContent, SelectItem, SelectGroup, SelectLabel };