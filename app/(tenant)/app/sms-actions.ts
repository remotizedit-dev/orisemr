"use server";

import { revalidatePath } from "next/cache";
import { requireClinicStaff } from "@/lib/session";
import {
  sendAppointmentConfirmationSms,
  sendInvoiceSms,
  sendPrescriptionSms,
  type TenantSmsSendResult,
} from "@/lib/sms/service";

export async function sendAppointmentSmsAction(
  appointmentId: string
): Promise<TenantSmsSendResult> {
  const { tenant } = await requireClinicStaff();
  const res = await sendAppointmentConfirmationSms({
    tenantId: tenant.id,
    appointmentId,
  });
  revalidatePath("/app");
  revalidatePath("/app/appointments");
  return res;
}

export async function sendPrescriptionSmsAction(
  prescriptionId: string
): Promise<TenantSmsSendResult> {
  const { tenant } = await requireClinicStaff();
  const res = await sendPrescriptionSms({
    tenantId: tenant.id,
    prescriptionId,
  });
  revalidatePath("/app");
  revalidatePath("/app/prescriptions");
  return res;
}

export async function sendInvoiceSmsAction(
  invoiceId: string
): Promise<TenantSmsSendResult> {
  const { tenant } = await requireClinicStaff();
  const res = await sendInvoiceSms({
    tenantId: tenant.id,
    invoiceId,
  });
  revalidatePath("/app");
  revalidatePath("/app/billing");
  return res;
}
