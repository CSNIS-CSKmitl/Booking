import type { AdvisorFieldMode } from "$lib/roles";
import {
  getTodayDate,
  isValidRoomId,
  toBangkokIso,
  formatDisplayTime,
  checkOverlap,
  validateForm,
  getBookingDateInBangkok,
  getRecurringDates,
} from "$lib/utils/booking-helpers";
import PocketBase from "pocketbase";
import type { Room, Booking } from "$lib/types";
import { extractErrorMessage } from "$lib/error";
import { toast } from "svelte-sonner";

export class BookingFlow {
  // Form fields reactive state
  selectedRoomId = $state<string>("");
  bookingDate = $state<string>(getTodayDate());
  startTime = $state<string>("09:00");
  endTime = $state<string>("10:00");
  title = $state<string>("");
  notes = $state<string>("");
  advisorName = $state<string>("");
  advisorEmail = $state<string>("");
  isRecurring = $state(false);
  recurringUntil = $state<string>("");
  recurringDays = $state<number[]>([]);
  customBookerName = $state("");
  showConfirm = $state(false);

  // Operational reactive state
  rooms = $state<Room[]>([]);
  loadingRooms = $state(true);
  existingBookings = $state<Booking[]>([]);
  loadingBookings = $state(false);
  submitting = $state(false);
  submitError = $state<string | null>(null);
  submitSuccess = $state(false);
  validationError = $state<string | null>(null);

  isAdminGetter: () => boolean;
  advisorModeGetter?: () => AdvisorFieldMode;

  get isAdmin() {
    return this.isAdminGetter();
  }

  get advisorMode(): AdvisorFieldMode {
    return this.advisorModeGetter ? this.advisorModeGetter() : "hidden";
  }

  get isStudent() {
    return this.advisorMode === "strict_select";
  }
  pb: PocketBase | null = null;

  THAI_DAYS = [
    "อาทิตย์",
    "จันทร์",
    "อังคาร",
    "พุธ",
    "พฤหัสบดี",
    "ศุกร์",
    "เสาร์",
  ];

  recurringDaysText = $derived(
    this.recurringDays
      .map((d) => this.THAI_DAYS[d])
      .filter(Boolean)
      .join(", "),
  );

  constructor(
    isAdminGetter: () => boolean,
    advisorModeGetter?: () => AdvisorFieldMode,
  ) {
    this.isAdminGetter = isAdminGetter;
    this.advisorModeGetter = advisorModeGetter;
  }

  init(pbInstance: PocketBase) {
    this.pb = pbInstance;
    void this.loadRooms();
  }

  selectRoom(id: string) {
    this.selectedRoomId = id;
    this.validationError = null;
  }

  toggleDay(day: number) {
    if (this.recurringDays.includes(day)) {
      if (this.recurringDays.length > 1) {
        this.recurringDays = this.recurringDays.filter((d) => d !== day);
      } else {
        toast.error("ต้องเลือกวันจองซ้ำอย่างน้อย 1 วัน");
      }
    } else {
      this.recurringDays = [...this.recurringDays, day].sort();
    }
  }

  async loadRooms() {
    if (!this.pb) return;
    try {
      const data = await this.pb
        .collection("rooms")
        .getFullList<Room>({ sort: "name" });
      this.rooms = data;
    } catch (err) {
      console.error("Failed to load rooms", err);
      toast.error("ไม่สามารถโหลดรายการห้องได้", {
        description: "กรุณาลองรีเฟรชหน้าใหม่อีกครั้ง",
      });
    } finally {
      this.loadingRooms = false;
    }
  }

  async loadBookingsForSelected() {
    if (
      !this.pb ||
      !this.selectedRoomId ||
      !isValidRoomId(this.selectedRoomId)
    ) {
      this.existingBookings = [];
      return;
    }
    this.loadingBookings = true;
    try {
      const safeId = this.selectedRoomId;
      const data = await this.pb.collection("bookings").getFullList({
        filter: `field = "${safeId}"`,
        sort: "start_time",
      });
      const allBookings = data as unknown as Booking[];

      this.existingBookings = allBookings.filter((b) => {
        if (b.status === "cancelled") return false;
        return getBookingDateInBangkok(b.start_time) === this.bookingDate;
      });
    } catch (err: any) {
      console.error("Failed to load bookings", err);
      this.existingBookings = [];
      toast.error("ไม่สามารถโหลดตารางการจองได้", {
        description: extractErrorMessage(err, "กรุณาลองใหม่อีกครั้ง"),
      });
    } finally {
      this.loadingBookings = false;
    }
  }

  async fetchAllBookingsForRoom(): Promise<Booking[]> {
    if (
      !this.pb ||
      !this.selectedRoomId ||
      !isValidRoomId(this.selectedRoomId)
    ) {
      return [];
    }
    const safeId = this.selectedRoomId;
    const data = await this.pb.collection("bookings").getFullList({
      filter: `field = "${safeId}"`,
      sort: "start_time",
    });
    const all = data as unknown as Booking[];
    return all.filter((b) => b.status !== "cancelled");
  }

  async handleSubmit(e: Event) {
    e.preventDefault();
    this.validationError = null;
    this.submitError = null;

    const err = validateForm({
      selectedRoomId: this.selectedRoomId,
      bookingDate: this.bookingDate,
      startTime: this.startTime,
      endTime: this.endTime,
      title: this.title,
      advisorName: this.advisorName,
      advisorMode: this.advisorMode,
      isStudent: this.isStudent,
      isRecurring: this.isRecurring,
      recurringUntil: this.recurringUntil,
      recurringDays: this.recurringDays,
    });
    if (err) {
      this.validationError = err;
      toast.error("ระบุข้อมูลไม่ครบถ้วน", { description: err });
      return;
    }

    if (!this.pb || !isValidRoomId(this.selectedRoomId)) {
      this.submitError = "ระบบไม่พร้อมใช้งาน";
      toast.error("ระบบไม่พร้อมใช้งาน", {
        description: "กรุณารีเฟรชหน้าแล้วลองใหม่",
      });
      return;
    }

    this.submitting = true;
    try {
      const allActive = await this.fetchAllBookingsForRoom();
      this.existingBookings = allActive.filter(
        (b) => getBookingDateInBangkok(b.start_time) === this.bookingDate,
      );

      const datesToCheck = this.isRecurring
        ? getRecurringDates(
            this.bookingDate,
            this.recurringUntil,
            this.recurringDays,
          )
        : [this.bookingDate];

      if (this.isRecurring && datesToCheck.length === 0) {
        this.validationError =
          "ไม่มีวันที่ตรงกับเงื่อนไขการจองซ้ำในช่วงเวลาที่กำหนด";
        toast.error("ไม่พบวันที่ตรงกับเงื่อนไข", {
          description: this.validationError,
        });
        return;
      }

      for (const date of datesToCheck) {
        const dayBookings = allActive.filter(
          (b) => getBookingDateInBangkok(b.start_time) === date,
        );
        const conflict = checkOverlap(
          dayBookings,
          date,
          this.startTime,
          this.endTime,
        );
        if (conflict) {
          const cStart = formatDisplayTime(conflict.start_time);
          const cEnd = formatDisplayTime(conflict.end_time);
          const datePrefix = this.isRecurring ? `วันที่ ${date} ` : "";
          this.validationError = `${datePrefix}เวลานี้ชนกับการจอง "${conflict.title}" (${cStart}-${cEnd})`;
          toast.error("ช่วงเวลานี้ถูกจองแล้ว", {
            description: this.validationError,
          });
          return;
        }
      }

      this.showConfirm = true;
    } catch (err: any) {
      console.error("Validation/Overlap check failed", err);
      this.submitError = extractErrorMessage(
        err,
        "เกิดข้อผิดพลาดในการตรวจสอบห้อง",
      );
      toast.error("ตรวจสอบข้อมูลไม่สำเร็จ", {
        description: this.submitError ?? "",
      });
    } finally {
      this.submitting = false;
    }
  }

  async executeSubmit() {
    this.submitting = true;
    this.validationError = null;
    this.submitError = null;
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: this.selectedRoomId,
          date: this.bookingDate,
          startTime: this.startTime,
          endTime: this.endTime,
          title: this.title.trim(),
          notes: this.notes.trim(),
          advisorName: this.advisorName.trim(),
          advisorEmail: this.advisorEmail.trim(),
          isRecurring: this.isRecurring,
          recurringUntil: this.recurringUntil,
          recurringDays: this.recurringDays,
          customBookerName: this.customBookerName.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          extractErrorMessage(errorData, "เซิร์ฟเวอร์ปฏิเสธการจอง"),
        );
      }

      this.submitSuccess = true;
      this.title = "";
      this.notes = "";
      this.advisorName = "";
      this.advisorEmail = "";
      this.isRecurring = false;
      this.recurringUntil = "";
      this.customBookerName = "";
      toast.success("จองห้องเรียบร้อยแล้ว", {
        description: "บันทึกการจองและอนุมัติอัตโนมัติเรียบร้อย",
      });

      this.showConfirm = false;
      await this.loadBookingsForSelected();
    } catch (err: any) {
      console.error("Submit failed", err);
      this.submitError = extractErrorMessage(
        err,
        "ส่งคำขอไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
      );
      toast.error("ส่งคำขอไม่สำเร็จ", { description: this.submitError ?? "" });
      this.showConfirm = false;
    } finally {
      this.submitting = false;
    }
  }

  getRoomName(id: string): string {
    return this.rooms.find((r) => r.id === id)?.name ?? "";
  }

  getRoomLocation(id: string): string {
    return this.rooms.find((r) => r.id === id)?.location ?? "";
  }
}
