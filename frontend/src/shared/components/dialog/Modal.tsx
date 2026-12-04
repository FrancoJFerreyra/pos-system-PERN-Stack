import type { ReactNode } from "react";
import { Dialog, Portal } from "@ark-ui/react";
import Card from "../card/Card";
import { modal } from "./Modal.variants";

type Props = {
  children: ReactNode;
  open: boolean;
  title: string;
  onClose: () => void;
};

const Modal = ({ children, open, title, onClose }: Props) => {
  const styles = modal();

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop className={styles.backdrop()} />
        <Dialog.Positioner className={styles.positioner()}>
          <Dialog.Content className={styles.content()}>
            <Card padding="lg" className="flex flex-col gap-6">
              <Dialog.Title className={styles.title()}>{title}</Dialog.Title>
              {children}
            </Card>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};

export default Modal;
