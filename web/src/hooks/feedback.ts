import { useMutation } from "@tanstack/react-query";
import { sendFeedback } from "../api/feedback";

export function useSendFeedback() {
  return useMutation({ mutationFn: sendFeedback, retry: false });
}
