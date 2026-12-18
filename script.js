/* ==========================================================================
   Cadence — Doctor Appointment Scheduler
   100% Vanilla ES6+ JavaScript (Offline-Ready, Zero Dependencies)
   ========================================================================== */

(() => {
  'use strict';

  // ------------------------------------------------------------------------
  // Constants & Storage Keys
  // ------------------------------------------------------------------------
  const STORAGE_KEYS = {
    THEME: 'cadence_theme',
    DOCTORS: 'cadence_doctors',
    APPOINTMENTS: 'cadence_appointments',
    VIEW: 'cadence_view',
    TAB: 'cadence_tab',
    SELECTED_DOCTOR: 'cadence_selected_doctor',
    SELECTED_DATE: 'cadence_selected_date',
  };

  const TIME_SLOTS = [
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '12:00',
    '12:30',
    '13:00',
    '13:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
  ];

  const MORNING_SLOTS = TIME_SLOTS.slice(0, 8);
  const LUNCH_TIME_SLOTS = TIME_SLOTS.slice(8, 10);
  const AFTERNOON_SLOTS = TIME_SLOTS.slice(10);
  const LUNCH_SLOTS = new Set(LUNCH_TIME_SLOTS);
  const BOOKABLE_SLOTS_PER_DAY = MORNING_SLOTS.length + AFTERNOON_SLOTS.length; // 14

  const DEFAULT_DOCTORS = [
    {
      id: 'doc-aarav',
      name: 'Dr. Aarav Deshmukh',
      specialty: 'Cardiology',
      fee: 1200,
      experience: '14 yrs exp',
    },
    {
      id: 'doc-meera',
      name: 'Dr. Meera Kulkarni',
      specialty: 'Dermatology',
      fee: 900,
      experience: '11 yrs exp',
    },
    {
      id: 'doc-rohan',
      name: 'Dr. Rohan Chatterjee',
      specialty: 'Pediatrics',
      fee: 800,
      experience: '9 yrs exp',
    },
    {
      id: 'doc-ananya',
      name: 'Dr. Ananya Nair',
      specialty: 'Orthopedics',
      fee: 1100,
      experience: '16 yrs exp',
    },
    {
      id: 'doc-vikram',
      name: 'Dr. Vikramaditya Rao',
      specialty: 'Neurology',
      fee: 1400,
      experience: '18 yrs exp',
    },
  ];

  const WALKTHROUGH_STEPS = [
    {
      caption: 'Select a specialist and valid clinic day from the pill strip (Mon–Sat).',
      html: `
        <div class="preview-snippet-row">
          <span><strong>Dr. Aarav Deshmukh</strong> &middot; Cardiology</span>
          <span class="mono-num">&#8377;1,200</span>
        </div>
        <div class="preview-snippet-row">
          <span>Sunday &amp; Past Dates</span>
          <span class="preview-accent-text">Automatically Blocked</span>
        </div>
      `,
    },
    {
      caption: 'Pick any open 30-minute Morning or Afternoon consultation window.',
      html: `
        <div class="preview-mini-slots mono-num">
          <div class="preview-mini-slot">12:30 &middot; Free</div>
          <div class="preview-mini-slot is-lunch">13:00 &middot; Lunch</div>
          <div class="preview-mini-slot is-active">14:00 &middot; Selected</div>
        </div>
        <div class="preview-snippet-row">
          <span>Lunch Window (1:00&ndash;2:00 PM)</span>
          <span class="preview-accent-text">Locked</span>
        </div>
      `,
    },
    {
      caption: 'Strict 10-digit phone check guards against double-booking across doctors.',
      html: `
        <div class="preview-snippet-row">
          <span>Phone: <strong class="mono-num">9876543210</strong></span>
          <span class="mono-num">10 / 10 digits</span>
        </div>
        <div class="preview-snippet-row">
          <span>Same-Time Cross-Doctor Guard</span>
          <span class="preview-accent-text">Auto-Suggest Ready</span>
        </div>
      `,
    },
    {
      caption: 'Print slip, share on WhatsApp, save .ics calendar, or reschedule anytime.',
      html: `
        <div class="preview-snippet-row">
          <span class="mono-num preview-accent-text">CAD-4829</span>
          <span>Confirmed &middot; Stored Offline</span>
        </div>
        <div class="preview-mini-slots">
          <div class="preview-mini-slot">Print Slip</div>
          <div class="preview-mini-slot">WhatsApp</div>
          <div class="preview-mini-slot">Save .ICS</div>
        </div>
      `,
    },
  ];

  // ------------------------------------------------------------------------
  // Safe Storage Helpers (Try/Catch Protected)
  // ------------------------------------------------------------------------
  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or private-mode restriction
    }
  }

  function readStringStorage(key, fallback = null) {
    try {
      const val = window.localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch {
      return fallback;
    }
  }

  function writeStringStorage(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch {
      // Ignore storage error
    }
  }

  // ------------------------------------------------------------------------
  // Date & Time Utilities (Local Clock Safe)
  // ------------------------------------------------------------------------
  function getTodayDateStr(now = new Date()) {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getOffsetDateStr(offsetDays, baseDateStr = null) {
    const base = baseDateStr ? parseLocalDate(baseDateStr) : new Date();
    const d = base
      ? new Date(base.getFullYear(), base.getMonth(), base.getDate())
      : new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offsetDays);
    return getTodayDateStr(d);
  }

  function parseLocalDate(dateStr) {
    if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return null;
    }
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
      return null;
    }
    return dt;
  }

  function getMondayOfWeek(dateStr) {
    const dt = parseLocalDate(dateStr) || new Date();
    const copy = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const day = copy.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    const diff = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diff);
    return getTodayDateStr(copy);
  }

  function isPastDate(dateStr) {
    const dt = parseLocalDate(dateStr);
    if (!dt) return true;
    return dateStr < getTodayDateStr();
  }

  function isSunday(dateStr) {
    const dt = parseLocalDate(dateStr);
    if (!dt) return false;
    return dt.getDay() === 0;
  }

  function getNextMondayStr(fromDateStr) {
    const base = parseLocalDate(fromDateStr) || new Date();
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    while (dt.getDay() === 0) {
      dt.setDate(dt.getDate() + 1);
    }
    return getTodayDateStr(dt);
  }

  function slotToMinutes(slot) {
    const [h, m] = slot.split(':').map(Number);
    return h * 60 + m;
  }

  function minutesToSlot(totalMinutes) {
    const h = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const m = String(totalMinutes % 60).padStart(2, '0');
    return `${h}:${m}`;
  }

  function isLunchSlot(slot) {
    return LUNCH_SLOTS.has(slot);
  }

  function isPastSlot(dateStr, slot, now = new Date()) {
    const todayStr = getTodayDateStr(now);
    if (dateStr < todayStr) return true;
    if (dateStr > todayStr) return false;
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return slotToMinutes(slot) <= nowMinutes;
  }

  function formatTime12(slot) {
    const [hStr, mStr] = slot.split(':');
    const hour = Number(hStr);
    const suffix = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${hour12}:${mStr} ${suffix}`;
  }

  function formatDisplayDate(dateStr) {
    const dt = parseLocalDate(dateStr);
    if (!dt) return dateStr || '—';
    return dt.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function formatMonthRangeHeading(startStr, endStr) {
    const startDt = parseLocalDate(startStr);
    const endDt = parseLocalDate(endStr);
    if (!startDt || !endDt) return '';
    const startLabel = startDt.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
    const endLabel = endDt.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });
    if (startLabel === endLabel) return startLabel;
    const startShort = startDt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    const endShort = endDt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    return `${startShort} — ${endShort}`;
  }

  function formatFee(fee) {
    return `₹${Number(fee).toLocaleString('en-IN')}`;
  }

  function normalizePhone(raw) {
    return String(raw || '').replace(/\D/g, '').slice(0, 10);
  }

  function enforceTenDigitInput(inputEl) {
    if (!inputEl) return '';
    const cleaned = String(inputEl.value || '').replace(/\D/g, '').slice(0, 10);
    if (inputEl.value !== cleaned) {
      inputEl.value = cleaned;
    }
    return cleaned;
  }

  function formatPhoneDisplay(phone) {
    if (/^\d{10}$/.test(phone)) {
      return `${phone.slice(0, 5)} ${phone.slice(5)}`;
    }
    return phone;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ------------------------------------------------------------------------
  // State Initialization & Reload Restoration
  // ------------------------------------------------------------------------
  function loadInitialDoctors() {
    const saved = readStorage(STORAGE_KEYS.DOCTORS, null);
    if (Array.isArray(saved) && saved.length >= 4) {
      const sanitized = saved.filter(
        (d) =>
          d &&
          typeof d.id === 'string' &&
          typeof d.name === 'string' &&
          typeof d.specialty === 'string' &&
          Number.isFinite(Number(d.fee))
      );
      if (sanitized.length >= 4) {
        return sanitized;
      }
    }
    return [...DEFAULT_DOCTORS];
  }

  function normalizeLoadedAppointment(raw, doctorsList) {
    if (!raw || typeof raw !== 'object') return null;

    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    const doctorId = typeof raw.doctorId === 'string' ? raw.doctorId.trim() : '';
    const date = typeof raw.date === 'string' ? raw.date.trim() : '';
    const slot = typeof raw.slot === 'string' ? raw.slot.trim() : '';
    if (!id || !doctorId || !date || !slot) return null;

    const rawName =
      typeof raw.patientName === 'string'
        ? raw.patientName
        : typeof raw.name === 'string'
          ? raw.name
          : '';
    const patientName = rawName.trim() || 'Patient';

    const rawPhone =
      raw.phone !== undefined && raw.phone !== null
        ? raw.phone
        : raw.patientPhone !== undefined && raw.patientPhone !== null
          ? raw.patientPhone
          : '';
    const phone = normalizePhone(rawPhone);

    const matchedDoc = Array.isArray(doctorsList)
      ? doctorsList.find((d) => d.id === doctorId)
      : null;
    const fee = Number.isFinite(Number(raw.fee))
      ? Number(raw.fee)
      : matchedDoc
        ? matchedDoc.fee
        : 0;

    const normalized = {
      id,
      doctorId,
      date,
      slot,
      patientName,
      phone,
      fee,
      status: raw.status === 'cancelled' ? 'cancelled' : 'confirmed',
      createdAt:
        typeof raw.createdAt === 'string' && raw.createdAt
          ? raw.createdAt
          : new Date().toISOString(),
    };

    if (typeof raw.updatedAt === 'string' && raw.updatedAt) {
      normalized.updatedAt = raw.updatedAt;
    }
    if (typeof raw.cancelledAt === 'string' && raw.cancelledAt) {
      normalized.cancelledAt = raw.cancelledAt;
    }

    return normalized;
  }

  function loadInitialAppointments(doctorsList) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.APPOINTMENTS);
      if (raw === null || raw === '') {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed
        .map((item) => normalizeLoadedAppointment(item, doctorsList))
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  const initialDoctors = loadInitialDoctors();
  const initialAppointments = loadInitialAppointments(initialDoctors);
  const savedDoctorId = readStringStorage(STORAGE_KEYS.SELECTED_DOCTOR, '');
  const resolvedDoctorId = initialDoctors.some((d) => d.id === savedDoctorId)
    ? savedDoctorId
    : initialDoctors[0]
      ? initialDoctors[0].id
      : '';

  const todayInitial = getTodayDateStr();
  const savedDate = readStringStorage(STORAGE_KEYS.SELECTED_DATE, '');
  const resolvedDate =
    parseLocalDate(savedDate) && !isPastDate(savedDate) ? savedDate : todayInitial;

  const savedView = readStringStorage(STORAGE_KEYS.VIEW, 'cover');
  const resolvedView = savedView === 'scheduler' ? 'scheduler' : 'cover';

  const savedTab = readStringStorage(STORAGE_KEYS.TAB, 'booking-desk');
  const resolvedTab = savedTab === 'appointments' ? 'appointments' : 'booking-desk';

  const state = {
    theme: readStringStorage(STORAGE_KEYS.THEME, 'light') === 'dark' ? 'dark' : 'light',
    view: resolvedView,
    activeTab: resolvedTab,
    doctors: initialDoctors,
    appointments: initialAppointments,
    selectedDoctorId: resolvedDoctorId,
    selectedDate: resolvedDate,
    dateStripStart: getMondayOfWeek(resolvedDate),
    selectedSlot: null,
    lastBookedId: null,
    walkthroughIndex: 0,
    doctorSearch: '',
    apptSearch: '',
    apptDoctorFilter: 'all',
    apptStatusFilter: 'all',
    pendingCancelId: null,
    reschedule: {
      appointmentId: null,
      doctorId: '',
      date: '',
      phone: '',
      slot: null,
    },
  };

  // ------------------------------------------------------------------------
  // DOM Element References
  // ------------------------------------------------------------------------
  const el = {
    coverScreen: document.getElementById('cover-screen'),
    workspaceApp: document.getElementById('workspace-app'),
    launchBtn: document.getElementById('launch-scheduler-btn'),
    backToCoverBtn: document.getElementById('back-to-cover-btn'),
    coverThemeToggle: document.getElementById('cover-theme-toggle'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    coverStatDoctors: document.getElementById('cover-stat-doctors'),
    coverStatToday: document.getElementById('cover-stat-today'),
    coverLiveClock: document.getElementById('cover-live-clock'),
    coverClinicStatus: document.getElementById('cover-clinic-status'),
    coverClinicStatusText: document.getElementById('cover-clinic-status-text'),
    coverMarqueeTrack: document.getElementById('cover-marquee-track'),

    walkthroughSteps: Array.from(document.querySelectorAll('.walkthrough-step')),
    walkthroughStepCounter: document.getElementById('walkthrough-step-counter'),
    walkthroughProgressBar: document.getElementById('walkthrough-progress-bar'),
    walkthroughPreviewBody: document.getElementById('walkthrough-preview-body'),
    walkthroughPreviewCaption: document.getElementById('walkthrough-preview-caption'),
    walkthroughNextBtn: document.getElementById('walkthrough-next-btn'),

    topbarNav: document.getElementById('topbar-nav'),
    navBookingDesk: document.getElementById('nav-booking-desk'),
    navAppointments: document.getElementById('nav-appointments'),
    navUnderline: document.getElementById('nav-underline'),
    statToday: document.getElementById('stat-today'),
    statUpcoming: document.getElementById('stat-upcoming'),

    doctorCount: document.getElementById('doctor-count'),
    addDoctorBtn: document.getElementById('add-doctor-btn'),
    doctorSearch: document.getElementById('doctor-search'),
    clearDoctorSearch: document.getElementById('clear-doctor-search'),
    doctorList: document.getElementById('doctor-list'),

    liveAvailabilityDot: document.getElementById('live-availability-dot'),
    activeSlotSummary: document.getElementById('active-slot-summary'),
    activeDoctorName: document.getElementById('active-doctor-name'),
    activeDoctorMeta: document.getElementById('active-doctor-meta'),
    dateTodayBtn: document.getElementById('date-today-btn'),
    dateTomorrowBtn: document.getElementById('date-tomorrow-btn'),
    nextAvailableBtn: document.getElementById('next-available-btn'),
    dateStripMonth: document.getElementById('date-strip-month'),
    datePrevWeekBtn: document.getElementById('date-prev-week-btn'),
    dateNextWeekBtn: document.getElementById('date-next-week-btn'),
    datePillStrip: document.getElementById('date-pill-strip'),
    sundayBanner: document.getElementById('sunday-banner'),
    jumpMondayBtn: document.getElementById('jump-monday-btn'),
    selectedDateLabel: document.getElementById('selected-date-label'),
    slotGrid: document.getElementById('slot-grid'),

    bookingForm: document.getElementById('booking-form'),
    ticketIdStamp: document.getElementById('ticket-id-stamp'),
    summaryDoctor: document.getElementById('summary-doctor'),
    summaryDate: document.getElementById('summary-date'),
    summarySlot: document.getElementById('summary-slot'),
    summaryFee: document.getElementById('summary-fee'),
    patientName: document.getElementById('patient-name'),
    patientPhone: document.getElementById('patient-phone'),
    phoneDigitHint: document.getElementById('phone-digit-hint'),
    returningPatientHint: document.getElementById('returning-patient-hint'),
    bookingError: document.getElementById('booking-error'),
    bookingReceipt: document.getElementById('booking-receipt'),
    receiptDetails: document.getElementById('receipt-details'),
    receiptPrintBtn: document.getElementById('receipt-print-btn'),
    receiptWhatsappLink: document.getElementById('receipt-whatsapp-link'),
    receiptCopyBtn: document.getElementById('receipt-copy-btn'),
    receiptIcsBtn: document.getElementById('receipt-ics-btn'),
    clearSlotBtn: document.getElementById('clear-slot-btn'),
    confirmBookingBtn: document.getElementById('confirm-booking-btn'),

    appointmentsSection: document.getElementById('appointments-section'),
    appointmentsFilteredCount: document.getElementById('appointments-filtered-count'),
    apptSearch: document.getElementById('appt-search'),
    apptDoctorDropdown: document.getElementById('appt-doctor-dropdown'),
    statusFilterBtns: Array.from(document.querySelectorAll('[data-status-filter]')),
    exportCsvBtn: document.getElementById('export-csv-btn'),
    appointmentsList: document.getElementById('appointments-list'),

    addDoctorModal: document.getElementById('add-doctor-modal'),
    addDoctorModalClose: document.getElementById('add-doctor-modal-close'),
    addDoctorForm: document.getElementById('add-doctor-form'),
    newDoctorName: document.getElementById('new-doctor-name'),
    newDoctorSpecialty: document.getElementById('new-doctor-specialty'),
    newDoctorExperience: document.getElementById('new-doctor-experience'),
    newDoctorFee: document.getElementById('new-doctor-fee'),
    addDoctorError: document.getElementById('add-doctor-error'),
    addDoctorCancelBtn: document.getElementById('add-doctor-cancel-btn'),

    cancelModal: document.getElementById('cancel-modal'),
    cancelModalClose: document.getElementById('cancel-modal-close'),
    cancelModalKeep: document.getElementById('cancel-modal-keep'),
    cancelModalConfirm: document.getElementById('cancel-modal-confirm'),
    cancelModalSummary: document.getElementById('cancel-modal-summary'),

    rescheduleModal: document.getElementById('reschedule-modal'),
    rescheduleModalClose: document.getElementById('reschedule-modal-close'),
    rescheduleCurrentInfo: document.getElementById('reschedule-current-info'),
    rescheduleForm: document.getElementById('reschedule-form'),
    rescheduleDoctorDropdown: document.getElementById('reschedule-doctor-dropdown'),
    rescheduleDate: document.getElementById('reschedule-date'),
    reschedulePhone: document.getElementById('reschedule-phone'),
    reschedulePhoneHint: document.getElementById('reschedule-phone-hint'),
    rescheduleSundayBanner: document.getElementById('reschedule-sunday-banner'),
    rescheduleSlotGrid: document.getElementById('reschedule-slot-grid'),
    rescheduleError: document.getElementById('reschedule-error'),
    rescheduleCancelBtn: document.getElementById('reschedule-cancel-btn'),
    rescheduleConfirmBtn: document.getElementById('reschedule-confirm-btn'),

    printSlipRoot: document.getElementById('print-slip-root'),
    toastContainer: document.getElementById('toast-container'),
  };

  // ------------------------------------------------------------------------
  // Custom Swiss-Editorial Dropdown Component
  // ------------------------------------------------------------------------
  const customDropdowns = [];

  function closeAllCustomDropdowns(except = null) {
    for (const dd of customDropdowns) {
      if (dd !== except) dd.close();
    }
  }

  function createCustomDropdown(rootEl, { options = [], value = '', onChange }) {
    if (!rootEl) return null;

    const trigger = rootEl.querySelector('.custom-select-trigger');
    const valueSpan = rootEl.querySelector('.custom-select-value');
    const menu = rootEl.querySelector('.custom-select-menu');

    let currentOptions = options;
    let currentValue = value;
    let focusedIndex = -1;

    const controller = {
      isOpen() {
        return rootEl.classList.contains('is-open');
      },
      open() {
        closeAllCustomDropdowns(controller);
        rootEl.classList.add('is-open');
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
        const idx = currentOptions.findIndex((o) => o.value === currentValue);
        focusedIndex = idx >= 0 ? idx : 0;
        syncFocusedOption();
      },
      close() {
        rootEl.classList.remove('is-open');
        if (trigger) trigger.setAttribute('aria-expanded', 'false');
        focusedIndex = -1;
        syncFocusedOption();
      },
      toggle() {
        if (controller.isOpen()) {
          controller.close();
        } else {
          controller.open();
        }
      },
      setOptions(newOptions) {
        currentOptions = newOptions;
        renderOptions();
        syncTriggerText();
      },
      setValue(newValue, notify = false) {
        currentValue = newValue;
        renderOptions();
        syncTriggerText();
        if (notify && typeof onChange === 'function') {
          onChange(currentValue);
        }
      },
      getValue() {
        return currentValue;
      },
    };

    function syncTriggerText() {
      const selected = currentOptions.find((o) => o.value === currentValue) || currentOptions[0];
      if (valueSpan && selected) {
        valueSpan.textContent = selected.label;
      }
    }

    function syncFocusedOption() {
      if (!menu) return;
      const optEls = Array.from(menu.querySelectorAll('.custom-select-option'));
      optEls.forEach((btn, idx) => {
        btn.classList.toggle('is-focused', idx === focusedIndex);
      });
    }

    function renderOptions() {
      if (!menu) return;
      menu.innerHTML = currentOptions
        .map((opt) => {
          const isSelected = opt.value === currentValue;
          return `
            <button
              type="button"
              class="custom-select-option ${isSelected ? 'is-selected' : ''}"
              role="option"
              data-value="${escapeHtml(opt.value)}"
              aria-selected="${isSelected ? 'true' : 'false'}"
            >
              <span class="custom-select-option-label">
                <span class="custom-select-option-main">${escapeHtml(opt.label)}</span>
                ${
                  opt.sub
                    ? `<span class="custom-select-option-sub">${escapeHtml(opt.sub)}</span>`
                    : ''
                }
              </span>
              <svg
                class="custom-select-check"
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 8.5L6.5 11.5L12.5 4.5"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          `;
        })
        .join('');
    }

    if (trigger) {
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        controller.toggle();
      });

      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!controller.isOpen()) {
            controller.open();
          } else if (currentOptions.length > 0) {
            const delta = e.key === 'ArrowDown' ? 1 : -1;
            focusedIndex =
              (focusedIndex + delta + currentOptions.length) % currentOptions.length;
            syncFocusedOption();
          }
        } else if (e.key === 'Enter' || e.key === ' ') {
          if (controller.isOpen() && focusedIndex >= 0 && currentOptions[focusedIndex]) {
            e.preventDefault();
            const chosen = currentOptions[focusedIndex];
            controller.setValue(chosen.value, true);
            controller.close();
          }
        } else if (e.key === 'Escape' && controller.isOpen()) {
          e.preventDefault();
          e.stopPropagation();
          controller.close();
        }
      });
    }

    if (menu) {
      menu.addEventListener('click', (e) => {
        const optBtn = e.target.closest('.custom-select-option');
        if (!optBtn) return;
        const val = optBtn.dataset.value;
        if (val === undefined) return;
        controller.setValue(val, true);
        controller.close();
        if (trigger) trigger.focus();
      });
    }

    renderOptions();
    syncTriggerText();
    customDropdowns.push(controller);
    return controller;
  }

  let apptDoctorDropdownCtrl = null;
  let rescheduleDoctorDropdownCtrl = null;

  // ------------------------------------------------------------------------
  // Domain Logic & Validation
  // ------------------------------------------------------------------------
  function getDoctorById(doctorId) {
    return state.doctors.find((d) => d.id === doctorId) || null;
  }

  function generateBookingId() {
    const existing = new Set(state.appointments.map((a) => a.id));
    let candidate = '';
    do {
      const code = Math.floor(1000 + Math.random() * 9000);
      candidate = `CAD-${code}`;
    } while (existing.has(candidate));
    return candidate;
  }

  function getActiveAppointments() {
    return state.appointments.filter((apt) => apt.status !== 'cancelled');
  }

  function isSlotTaken(doctorId, dateStr, slot, excludeAppointmentId = null) {
    return state.appointments.some(
      (apt) =>
        apt.status !== 'cancelled' &&
        apt.id !== excludeAppointmentId &&
        apt.doctorId === doctorId &&
        apt.date === dateStr &&
        apt.slot === slot
    );
  }

  function persistAppointments() {
    const serialized = state.appointments.map((apt) => {
      const record = {
        id: String(apt.id),
        doctorId: String(apt.doctorId),
        date: String(apt.date),
        slot: String(apt.slot),
        patientName: String(apt.patientName || '').trim() || 'Patient',
        phone: normalizePhone(apt.phone),
        fee: Number(apt.fee) || 0,
        status: apt.status === 'cancelled' ? 'cancelled' : 'confirmed',
        createdAt: apt.createdAt || new Date().toISOString(),
      };
      if (apt.updatedAt) record.updatedAt = apt.updatedAt;
      if (apt.cancelledAt) record.cancelledAt = apt.cancelledAt;
      return record;
    });
    state.appointments = serialized;
    writeStorage(STORAGE_KEYS.APPOINTMENTS, serialized);
  }

  function findPatientConflict(normalizedPhone, dateStr, slot, excludeAppointmentId = null) {
    const targetPhone = normalizePhone(normalizedPhone);
    if (!targetPhone) return null;
    return (
      state.appointments.find(
        (apt) =>
          apt.status !== 'cancelled' &&
          apt.id !== excludeAppointmentId &&
          normalizePhone(apt.phone) === targetPhone &&
          apt.date === dateStr &&
          apt.slot === slot
      ) || null
    );
  }

  function getSlotState(doctorId, dateStr, slot, excludeAppointmentId = null) {
    if (isLunchSlot(slot)) {
      return { status: 'lunch', label: 'Lunch Break', disabled: true };
    }
    if (!parseLocalDate(dateStr) || isPastDate(dateStr)) {
      return { status: 'past', label: 'Past', disabled: true };
    }
    if (isSunday(dateStr)) {
      return { status: 'closed', label: 'Closed', disabled: true };
    }
    if (isPastSlot(dateStr, slot)) {
      return { status: 'past', label: 'Past', disabled: true };
    }
    if (isSlotTaken(doctorId, dateStr, slot, excludeAppointmentId)) {
      return { status: 'booked', label: 'Booked', disabled: true };
    }
    return { status: 'free', label: 'Free', disabled: false };
  }

  function countFreeSlots(doctorId, dateStr) {
    if (!parseLocalDate(dateStr) || isPastDate(dateStr) || isSunday(dateStr)) {
      return 0;
    }
    return TIME_SLOTS.reduce((acc, slot) => {
      const info = getSlotState(doctorId, dateStr, slot);
      return info.status === 'free' ? acc + 1 : acc;
    }, 0);
  }

  function countBookedSlotsForDay(doctorId, dateStr) {
    if (!parseLocalDate(dateStr) || isSunday(dateStr)) return 0;
    let count = 0;
    for (const slot of TIME_SLOTS) {
      if (!isLunchSlot(slot) && isSlotTaken(doctorId, dateStr, slot)) {
        count += 1;
      }
    }
    return count;
  }

  function findNextAvailableSlot(doctorId, patientPhone = '', maxDaysAhead = 60) {
    const normalizedPhone = normalizePhone(patientPhone);
    const hasValidPhone = /^\d{10}$/.test(normalizedPhone);

    for (let offset = 0; offset <= maxDaysAhead; offset += 1) {
      const dateStr = getOffsetDateStr(offset);
      if (isSunday(dateStr)) continue;
      for (const slot of TIME_SLOTS) {
        const info = getSlotState(doctorId, dateStr, slot);
        if (info.status !== 'free') continue;
        if (hasValidPhone && findPatientConflict(normalizedPhone, dateStr, slot)) {
          continue;
        }
        return { date: dateStr, slot };
      }
    }
    return null;
  }

  function validateBookingRequest({
    doctorId,
    date,
    slot,
    patientName,
    patientPhone,
    excludeAppointmentId = null,
  }) {
    const doctor = getDoctorById(doctorId);
    if (!doctor) {
      return { valid: false, error: 'Please select a valid doctor from the roster.' };
    }

    if (!parseLocalDate(date)) {
      return { valid: false, error: 'Please select a valid appointment date.' };
    }

    if (isPastDate(date)) {
      return { valid: false, error: 'Appointments cannot be scheduled on a past date.' };
    }

    if (isSunday(date)) {
      return {
        valid: false,
        error: 'Clinic is closed on Sundays. Please choose Monday through Saturday.',
      };
    }

    if (!slot || !TIME_SLOTS.includes(slot)) {
      return { valid: false, error: 'Please select an available 30-minute time slot.' };
    }

    if (isLunchSlot(slot)) {
      return {
        valid: false,
        error: '1:00 PM to 2:00 PM (13:00 and 13:30) is reserved for Lunch Break and cannot be booked.',
      };
    }

    if (isPastSlot(date, slot)) {
      return {
        valid: false,
        error: 'The selected time slot has already passed. Please choose an upcoming slot.',
      };
    }

    if (isSlotTaken(doctorId, date, slot, excludeAppointmentId)) {
      return {
        valid: false,
        error: `${formatTime12(slot)} on ${formatDisplayDate(date)} with ${doctor.name} is already booked.`,
      };
    }

    const trimmedName = String(patientName || '').trim();
    if (trimmedName.length < 2) {
      return {
        valid: false,
        error: 'Please enter the patient’s full name (at least 2 characters).',
      };
    }

    const normalized = normalizePhone(patientPhone);
    if (!/^\d{10}$/.test(normalized)) {
      return {
        valid: false,
        error: 'Please enter an exact 10-digit phone number.',
      };
    }

    const conflict = findPatientConflict(normalized, date, slot, excludeAppointmentId);
    if (conflict) {
      const conflictDoc = getDoctorById(conflict.doctorId);
      const conflictDocName = conflictDoc ? conflictDoc.name : 'another specialist';
      return {
        valid: false,
        conflictPhone: normalized,
        error: `Double-booking prevented: Patient (${formatPhoneDisplay(normalized)}) already has an appointment with ${conflictDocName} at ${formatTime12(slot)} on ${formatDisplayDate(date)}.`,
      };
    }

    return {
      valid: true,
      normalizedPhone: normalized,
      trimmedName,
      doctor,
    };
  }

  function computeSummaryCounts(now = new Date()) {
    const todayStr = getTodayDateStr(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const active = getActiveAppointments();

    let todayCount = 0;
    let upcomingCount = 0;

    for (const apt of active) {
      if (apt.date === todayStr) {
        todayCount += 1;
        if (slotToMinutes(apt.slot) > nowMinutes) {
          upcomingCount += 1;
        }
      } else if (apt.date > todayStr) {
        upcomingCount += 1;
      }
    }

    return { todayCount, upcomingCount };
  }

  function getFilteredAppointments() {
    const query = state.apptSearch.trim().toLowerCase();
    const normalizedQueryPhone = normalizePhone(query);

    return state.appointments
      .filter((apt) => {
        if (state.apptStatusFilter !== 'all' && apt.status !== state.apptStatusFilter) {
          return false;
        }
        if (state.apptDoctorFilter !== 'all' && apt.doctorId !== state.apptDoctorFilter) {
          return false;
        }
        if (query) {
          const doc = getDoctorById(apt.doctorId);
          const docName = doc ? doc.name.toLowerCase() : '';
          const docSpec = doc ? doc.specialty.toLowerCase() : '';
          const aptName = String(apt.patientName || '').toLowerCase();
          const aptPhone = normalizePhone(apt.phone);
          const aptId = String(apt.id || '').toLowerCase();
          const matchName = aptName.includes(query);
          const matchId = aptId.includes(query);
          const matchDoc = docName.includes(query) || docSpec.includes(query);
          const matchPhone =
            aptPhone.includes(query) ||
            (normalizedQueryPhone.length > 0 && aptPhone.includes(normalizedQueryPhone));
          return matchName || matchId || matchDoc || matchPhone;
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        if (a.status !== b.status) {
          return a.status === 'confirmed' ? -1 : 1;
        }
        if (a.date !== b.date) {
          return a.date.localeCompare(b.date);
        }
        return a.slot.localeCompare(b.slot);
      });
  }

  // ------------------------------------------------------------------------
  // Theme Handling
  // ------------------------------------------------------------------------
  function getThemeIconSvg(theme) {
    if (theme === 'dark') {
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>`;
    }
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  }

  function applyTheme(theme, persist = true) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    if (persist) {
      writeStringStorage(STORAGE_KEYS.THEME, state.theme);
    }

    const nextLabel = state.theme === 'dark' ? 'Light Mode' : 'Dark Mode';
    const iconSvg = getThemeIconSvg(state.theme);

    [el.coverThemeToggle, el.themeToggleBtn].forEach((btn) => {
      if (!btn) return;
      const iconEl = btn.querySelector('.theme-icon');
      const labelEl = btn.querySelector('.theme-label');
      if (iconEl) iconEl.innerHTML = iconSvg;
      if (labelEl) labelEl.textContent = nextLabel;
    });
  }

  function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
  }

  // ------------------------------------------------------------------------
  // Cover Page Dynamic Features (Clock, Status, Walkthrough, Marquee)
  // ------------------------------------------------------------------------
  function updateCoverClockAndStatus() {
    const now = new Date();
    const day = now.getDay();
    const minutes = now.getHours() * 60 + now.getMinutes();

    if (el.coverLiveClock) {
      const datePart = now.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      });
      const timePart = now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      el.coverLiveClock.textContent = `${datePart} · ${timePart}`;
    }

    if (el.coverClinicStatus && el.coverClinicStatusText) {
      el.coverClinicStatus.classList.remove('is-lunch', 'is-closed');
      if (day === 0) {
        el.coverClinicStatus.classList.add('is-closed');
        el.coverClinicStatusText.textContent = 'CLOSED · Sunday';
      } else if (minutes >= 13 * 60 && minutes < 14 * 60) {
        el.coverClinicStatus.classList.add('is-lunch');
        el.coverClinicStatusText.textContent = 'LUNCH BREAK · 1:00–2:00 PM';
      } else if (minutes >= 9 * 60 && minutes < 17 * 60) {
        el.coverClinicStatusText.textContent = 'OPEN NOW · Accepting Slots';
      } else {
        el.coverClinicStatus.classList.add('is-closed');
        el.coverClinicStatusText.textContent = 'AFTER HOURS · Opens 09:00 AM';
      }
    }
  }

  function setWalkthroughStep(stepIndex) {
    const clamped =
      ((stepIndex % WALKTHROUGH_STEPS.length) + WALKTHROUGH_STEPS.length) %
      WALKTHROUGH_STEPS.length;
    state.walkthroughIndex = clamped;
    const stepData = WALKTHROUGH_STEPS[clamped];

    el.walkthroughSteps.forEach((btn, idx) => {
      const active = idx === clamped;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (el.walkthroughStepCounter) {
      el.walkthroughStepCounter.textContent = `Step 0${clamped + 1} / 0${WALKTHROUGH_STEPS.length}`;
    }

    if (el.walkthroughProgressBar) {
      el.walkthroughProgressBar.style.width = `${((clamped + 1) / WALKTHROUGH_STEPS.length) * 100}%`;
    }

    if (el.walkthroughPreviewBody) {
      el.walkthroughPreviewBody.classList.remove('is-animating');
      void el.walkthroughPreviewBody.offsetWidth;
      el.walkthroughPreviewBody.innerHTML = stepData.html;
      el.walkthroughPreviewBody.classList.add('is-animating');
    }

    if (el.walkthroughPreviewCaption) {
      el.walkthroughPreviewCaption.textContent = stepData.caption;
    }
  }

  function renderCoverMarquee() {
    if (!el.coverMarqueeTrack) return;
    const itemsHtml = state.doctors
      .map(
        (doc) => `
          <span class="marquee-item">
            <span class="marquee-dot" aria-hidden="true"></span>
            <span class="marquee-doc-name">${escapeHtml(doc.name)}</span>
            <span>${escapeHtml(doc.specialty)}</span>
            <span class="mono-num">${escapeHtml(formatFee(doc.fee))}</span>
            <span>${escapeHtml(doc.experience)}</span>
          </span>
        `
      )
      .join('');
    el.coverMarqueeTrack.innerHTML = itemsHtml + itemsHtml;
  }

  // ------------------------------------------------------------------------
  // Toast Notifications
  // ------------------------------------------------------------------------
  function showToast({ title, message, type = 'info' }) {
    if (!el.toastContainer) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type === 'success' ? 'is-success' : ''}`;
    toast.setAttribute('role', 'status');

    toast.innerHTML = `
      <div class="toast-body">
        <span class="toast-title">${escapeHtml(title)}</span>
        <span class="toast-message">${escapeHtml(message)}</span>
      </div>
      <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>
    `;

    const closeBtn = toast.querySelector('.toast-close');
    const removeToast = () => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    };

    if (closeBtn) {
      closeBtn.addEventListener('click', removeToast);
    }

    el.toastContainer.appendChild(toast);
    window.setTimeout(removeToast, 4200);
  }

  // ------------------------------------------------------------------------
  // View & Tab Persistence
  // ------------------------------------------------------------------------
  function setActiveTab(tabName, shouldScroll = false, persist = true) {
    state.activeTab = tabName === 'appointments' ? 'appointments' : 'booking-desk';
    if (persist) {
      writeStringStorage(STORAGE_KEYS.TAB, state.activeTab);
    }

    if (el.navBookingDesk && el.navAppointments) {
      el.navBookingDesk.classList.toggle('is-active', state.activeTab === 'booking-desk');
      el.navAppointments.classList.toggle('is-active', state.activeTab === 'appointments');
      updateNavUnderline();
    }

    if (shouldScroll && state.activeTab === 'appointments' && el.appointmentsSection) {
      el.appointmentsSection.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }

  function updateNavUnderline() {
    if (!el.topbarNav || !el.navUnderline) return;
    const activeLink = el.topbarNav.querySelector('.nav-link.is-active');
    if (!activeLink) {
      el.navUnderline.style.width = '0px';
      return;
    }
    const left = activeLink.offsetLeft;
    const width = activeLink.offsetWidth;
    el.navUnderline.style.width = `${width}px`;
    el.navUnderline.style.transform = `translateX(${left}px)`;
  }

  function showWorkspaceImmediate() {
    if (!el.coverScreen || !el.workspaceApp) return;
    state.view = 'scheduler';
    el.coverScreen.classList.add('is-hidden');
    el.coverScreen.classList.remove('is-leaving');
    el.workspaceApp.classList.remove('is-hidden');
    el.workspaceApp.setAttribute('aria-hidden', 'false');
    renderAll();
    setActiveTab(state.activeTab, state.activeTab === 'appointments', false);
    window.requestAnimationFrame(updateNavUnderline);
  }

  function openWorkspace() {
    if (!el.coverScreen || !el.workspaceApp) return;
    state.view = 'scheduler';
    writeStringStorage(STORAGE_KEYS.VIEW, 'scheduler');
    el.coverScreen.classList.add('is-leaving');
    window.setTimeout(() => {
      el.coverScreen.classList.add('is-hidden');
      el.coverScreen.classList.remove('is-leaving');
      el.workspaceApp.classList.remove('is-hidden');
      el.workspaceApp.setAttribute('aria-hidden', 'false');
      renderAll();
      setActiveTab(state.activeTab, false);
      window.requestAnimationFrame(updateNavUnderline);
    }, 180);
  }

  function returnToCover() {
    if (!el.coverScreen || !el.workspaceApp) return;
    closeAllCustomDropdowns();
    state.view = 'cover';
    writeStringStorage(STORAGE_KEYS.VIEW, 'cover');
    el.workspaceApp.classList.add('is-hidden');
    el.workspaceApp.setAttribute('aria-hidden', 'true');
    el.coverScreen.classList.remove('is-hidden');
    renderSummaryCounters();
  }

  // ------------------------------------------------------------------------
  // Share, Copy, Save to Calendar (.ics), Print Slip, & CSV Export
  // ------------------------------------------------------------------------
  function formatAppointmentSummaryText(apt, doc) {
    const docName = doc ? doc.name : 'Consulting Specialist';
    const docSpec = doc ? doc.specialty : 'Clinic Consultation';
    const statusText = apt.status === 'cancelled' ? 'Cancelled' : 'Confirmed';
    const patientName = String(apt.patientName || '').trim() || 'Patient';
    const phoneDisplay = formatPhoneDisplay(normalizePhone(apt.phone)) || '—';
    return [
      `Cadence Appointment Slip`,
      `Booking ID: ${apt.id} (${statusText})`,
      `Patient: ${patientName} (${phoneDisplay})`,
      `Doctor: ${docName} — ${docSpec}`,
      `Date: ${formatDisplayDate(apt.date)} (${apt.date})`,
      `Time Slot: ${formatTime12(apt.slot)} (${apt.slot}, 30 mins)`,
      `Consultation Fee: ${formatFee(apt.fee)}`,
      `Note: Please arrive 10 minutes prior to your scheduled 30-minute consultation.`,
    ].join('\n');
  }

  function buildWhatsAppUrl(apt, doc) {
    const text = formatAppointmentSummaryText(apt, doc);
    const digits = normalizePhone(apt.phone);
    return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
  }

  function copyAppointmentDetails(appointmentId) {
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt) return;
    const doc = getDoctorById(apt.doctorId);
    const text = formatAppointmentSummaryText(apt, doc);

    const onCopied = () => {
      showToast({
        title: `Copied · ${apt.id}`,
        message: 'Appointment summary copied to clipboard.',
        type: 'success',
      });
    };

    const fallbackCopy = () => {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        onCopied();
      } catch {
        showToast({
          title: 'Copy Unavailable',
          message: 'Please copy the appointment details manually.',
          type: 'info',
        });
      } finally {
        document.body.removeChild(textarea);
      }
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(onCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  function escapeIcsText(str) {
    return String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function formatIcsTimestamp(dateStr, slotStr) {
    const compactDate = dateStr.replace(/-/g, '');
    const compactTime = slotStr.replace(':', '') + '00';
    return `${compactDate}T${compactTime}`;
  }

  function formatIcsUtcStamp(dateObj = new Date()) {
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getUTCDate()).padStart(2, '0');
    const hh = String(dateObj.getUTCHours()).padStart(2, '0');
    const mm = String(dateObj.getUTCMinutes()).padStart(2, '0');
    const ss = String(dateObj.getUTCSeconds()).padStart(2, '0');
    return `${y}${m}${d}T${hh}${mm}${ss}Z`;
  }

  function downloadAppointmentIcs(appointmentId) {
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt) return;
    const doc = getDoctorById(apt.doctorId);
    const docName = doc ? doc.name : 'Consulting Specialist';
    const docSpec = doc ? doc.specialty : 'Clinical Consultation';

    const startMins = slotToMinutes(apt.slot);
    const endSlot = minutesToSlot(startMins + 30);

    const dtStart = formatIcsTimestamp(apt.date, apt.slot);
    const dtEnd = formatIcsTimestamp(apt.date, endSlot);
    const dtStamp = formatIcsUtcStamp(new Date());

    const patientName = String(apt.patientName || '').trim() || 'Patient';
    const phoneDisplay = formatPhoneDisplay(normalizePhone(apt.phone)) || '—';

    const description = [
      `Booking ID: ${apt.id}`,
      `Patient: ${patientName} (${phoneDisplay})`,
      `Doctor: ${docName} (${docSpec})`,
      `Fee: INR ${apt.fee}`,
      `Please arrive 10 minutes prior to your consultation.`,
    ].join('\n');

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Cadence//Doctor Appointment Scheduler//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${apt.id}@cadence.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeIcsText(`Cadence: ${docName} (${docSpec})`)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      `LOCATION:${escapeIcsText('Cadence Clinical Desk')}`,
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Appointment with ${docName} in 15 minutes (${apt.id})`)}`,
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ];

    const blob = new Blob([icsLines.join('\r\n')], {
      type: 'text/calendar;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cadence-${apt.id.toLowerCase()}-${apt.date}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast({
      title: `Calendar Saved · ${apt.id}`,
      message: `Downloaded .ics invite with 15-minute reminder.`,
      type: 'success',
    });
  }

  function cleanupPrintState() {
    document.body.classList.remove('printing-slip');
    if (el.printSlipRoot) {
      el.printSlipRoot.setAttribute('aria-hidden', 'true');
    }
  }

  function printAppointmentSlip(appointmentId) {
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt || !el.printSlipRoot) return;
    const doc = getDoctorById(apt.doctorId);

    const patientName = String(apt.patientName || '').trim() || 'Patient';
    const phoneDisplay = formatPhoneDisplay(normalizePhone(apt.phone)) || '—';

    el.printSlipRoot.innerHTML = `
      <div class="print-slip-card">
        <div class="print-slip-header">
          <div class="print-slip-brand">
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path
                d="M23.5 9.2A10.5 10.5 0 1 0 23.5 22.8"
                stroke="#0D0D0D"
                stroke-width="3.2"
                stroke-linecap="round"
              />
              <path
                d="M13 16h3.2l1.8-4.8 2.6 9.6 2.1-4.8H28"
                stroke="#D72638"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <circle cx="28" cy="16" r="1.8" fill="#D72638" />
            </svg>
            <div>
              <h1 class="print-slip-title">Cadence &middot; Appointment Slip</h1>
              <p class="print-slip-sub">Doctor Appointment Scheduler &middot; 30-Minute Consultation</p>
            </div>
          </div>
          <div class="print-slip-id">${escapeHtml(apt.id)}</div>
        </div>

        <div class="print-slip-grid">
          <div>
            <span class="print-kv-label">Patient Name</span>
            <span class="print-kv-val">${escapeHtml(patientName)}</span>
          </div>
          <div>
            <span class="print-kv-label">Patient Phone</span>
            <span class="print-kv-val mono-num">${escapeHtml(phoneDisplay)}</span>
          </div>
          <div>
            <span class="print-kv-label">Consulting Specialist</span>
            <span class="print-kv-val">${escapeHtml(doc ? doc.name : 'Specialist')}</span>
          </div>
          <div>
            <span class="print-kv-label">Specialty</span>
            <span class="print-kv-val">${escapeHtml(doc ? doc.specialty : 'Clinical Desk')}</span>
          </div>
          <div>
            <span class="print-kv-label">Appointment Date</span>
            <span class="print-kv-val mono-num">${escapeHtml(formatDisplayDate(apt.date))} (${escapeHtml(apt.date)})</span>
          </div>
          <div>
            <span class="print-kv-label">Time Slot</span>
            <span class="print-kv-val mono-num">${escapeHtml(apt.slot)} &ndash; ${escapeHtml(minutesToSlot(slotToMinutes(apt.slot) + 30))} (${escapeHtml(formatTime12(apt.slot))})</span>
          </div>
          <div>
            <span class="print-kv-label">Consultation Fee</span>
            <span class="print-kv-val mono-num">${escapeHtml(formatFee(apt.fee))}</span>
          </div>
          <div>
            <span class="print-kv-label">Booking Status</span>
            <span class="print-kv-val">${apt.status === 'cancelled' ? 'Cancelled' : 'Confirmed'}</span>
          </div>
        </div>

        <div class="print-slip-footer">
          <span>Please arrive 10 minutes prior to your scheduled 30-minute window.</span>
          <span>Cadence Clinical Desk</span>
        </div>
      </div>
    `;

    el.printSlipRoot.setAttribute('aria-hidden', 'false');
    document.body.classList.add('printing-slip');
    window.onafterprint = cleanupPrintState;

    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 60);
    });
  }

  function csvSafeCell(value) {
    let str = String(value === undefined || value === null ? '' : value);
    if (/^[=+\-@]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  }

  function exportAppointmentsCsv() {
    const rows = getFilteredAppointments();
    if (rows.length === 0) {
      showToast({
        title: 'Nothing to Export',
        message: 'No appointments match the current view.',
        type: 'info',
      });
      return;
    }

    const header = [
      'Booking ID',
      'Status',
      'Patient Name',
      'Phone',
      'Doctor',
      'Specialty',
      'Date',
      'Slot',
      'Fee (INR)',
    ];

    const lines = [header.map(csvSafeCell).join(',')];

    for (const apt of rows) {
      const doc = getDoctorById(apt.doctorId);
      const line = [
        apt.id,
        apt.status === 'cancelled' ? 'Cancelled' : 'Confirmed',
        apt.patientName,
        apt.phone,
        doc ? doc.name : 'Unknown',
        doc ? doc.specialty : '',
        apt.date,
        `${apt.slot} (${formatTime12(apt.slot)})`,
        apt.fee,
      ];
      lines.push(line.map(csvSafeCell).join(','));
    }

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `cadence-appointments-${getTodayDateStr()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    showToast({
      title: 'CSV Exported',
      message: `Downloaded ${rows.length} appointment record${rows.length === 1 ? '' : 's'}.`,
      type: 'success',
    });
  }

  // ------------------------------------------------------------------------
  // Horizontal Pill Date Strip Helpers & Renderer
  // ------------------------------------------------------------------------
  function ensureDateVisibleInStrip(dateStr) {
    const endDateStr = getOffsetDateStr(13, state.dateStripStart);
    if (dateStr < state.dateStripStart || dateStr > endDateStr) {
      state.dateStripStart = getMondayOfWeek(dateStr);
    }
  }

  function setSelectedDate(dateStr) {
    state.selectedDate = dateStr;
    writeStringStorage(STORAGE_KEYS.SELECTED_DATE, dateStr);
    ensureDateVisibleInStrip(dateStr);
  }

  function renderDatePillStrip() {
    if (!el.datePillStrip) return;

    const todayStr = getTodayDateStr();
    const tomorrowStr = getOffsetDateStr(1);
    const minWeekStart = getMondayOfWeek(todayStr);
    const endStr = getOffsetDateStr(13, state.dateStripStart);

    if (el.dateStripMonth) {
      el.dateStripMonth.textContent = formatMonthRangeHeading(state.dateStripStart, endStr);
    }

    if (el.datePrevWeekBtn) {
      el.datePrevWeekBtn.disabled = state.dateStripStart <= minWeekStart;
    }

    const pills = [];
    for (let i = 0; i < 14; i += 1) {
      const dateStr = getOffsetDateStr(i, state.dateStripStart);
      const dt = parseLocalDate(dateStr);
      const past = isPastDate(dateStr);
      const sun = isSunday(dateStr);
      const active = state.selectedDate === dateStr;

      const shortDay = dt.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase();
      const dayNum = String(dt.getDate()).padStart(2, '0');

      let tag = '';
      if (dateStr === todayStr) tag = 'Today';
      else if (dateStr === tomorrowStr) tag = 'Tmrw';
      else if (sun) tag = 'Closed';
      else if (past) tag = 'Past';
      else tag = dt.toLocaleDateString('en-IN', { month: 'short' });

      const classes = [
        'date-pill',
        active ? 'is-active' : '',
        past ? 'is-past' : '',
        sun ? 'is-sunday' : '',
      ]
        .filter(Boolean)
        .join(' ');

      pills.push(`
        <button
          type="button"
          class="${classes}"
          data-date="${dateStr}"
          role="option"
          aria-selected="${active ? 'true' : 'false'}"
          ${past ? 'disabled' : ''}
          ${sun ? 'aria-disabled="true"' : ''}
        >
          <span class="date-pill-day">${escapeHtml(shortDay)}</span>
          <span class="date-pill-num mono-num">${escapeHtml(dayNum)}</span>
          <span class="date-pill-tag">${escapeHtml(tag)}</span>
        </button>
      `);
    }

    el.datePillStrip.innerHTML = pills.join('');
  }

  // ------------------------------------------------------------------------
  // Render Functions
  // ------------------------------------------------------------------------
  function renderSummaryCounters() {
    const { todayCount, upcomingCount } = computeSummaryCounts();
    if (el.statToday) el.statToday.textContent = String(todayCount);
    if (el.statUpcoming) el.statUpcoming.textContent = String(upcomingCount);
    if (el.coverStatToday) el.coverStatToday.textContent = String(todayCount);
    if (el.coverStatDoctors) el.coverStatDoctors.textContent = String(state.doctors.length);
  }

  function renderDoctorRoster() {
    if (!el.doctorList) return;
    const query = state.doctorSearch.trim().toLowerCase();

    if (el.clearDoctorSearch) {
      el.clearDoctorSearch.classList.toggle('is-hidden', query.length === 0);
    }

    const filtered = state.doctors.filter((doc) => {
      if (!query) return true;
      return (
        doc.name.toLowerCase().includes(query) ||
        doc.specialty.toLowerCase().includes(query)
      );
    });

    if (el.doctorCount) {
      el.doctorCount.textContent = `${filtered.length} of ${state.doctors.length} specialists`;
    }

    if (filtered.length === 0) {
      el.doctorList.innerHTML = `
        <div class="doctor-empty-state">
          <p>No specialist matches "${escapeHtml(state.doctorSearch)}".</p>
          <button type="button" id="reset-doc-search-btn" class="btn-secondary-sm">Show All Doctors</button>
        </div>
      `;
      const resetBtn = document.getElementById('reset-doc-search-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.doctorSearch = '';
          if (el.doctorSearch) el.doctorSearch.value = '';
          renderDoctorRoster();
        });
      }
      return;
    }

    const sundayClosed = isSunday(state.selectedDate);
    const pastClosed = isPastDate(state.selectedDate);

    el.doctorList.innerHTML = filtered
      .map((doc) => {
        const isSelected = doc.id === state.selectedDoctorId;
        const freeCount = countFreeSlots(doc.id, state.selectedDate);
        const bookedCount = sundayClosed ? 0 : countBookedSlotsForDay(doc.id, state.selectedDate);
        const occupancyPct = sundayClosed
          ? 0
          : Math.min(100, Math.round((bookedCount / BOOKABLE_SLOTS_PER_DAY) * 100));

        const availLabel = sundayClosed
          ? 'Closed Sun'
          : pastClosed
            ? 'Past date'
            : `${freeCount} free`;

        const occupancyLabel = sundayClosed
          ? 'Clinic closed on Sunday'
          : `${bookedCount} / ${BOOKABLE_SLOTS_PER_DAY} booked`;

        return `
          <button
            type="button"
            class="doctor-row ${isSelected ? 'is-selected' : ''}"
            data-doctor-id="${escapeHtml(doc.id)}"
            role="option"
            aria-selected="${isSelected ? 'true' : 'false'}"
          >
            <div class="doctor-row-top">
              <span class="doctor-row-name">${escapeHtml(doc.name)}</span>
              <span class="doctor-row-fee mono-num">${formatFee(doc.fee)}</span>
            </div>
            <div class="doctor-row-meta">
              <span>${escapeHtml(doc.specialty)} &middot; ${escapeHtml(doc.experience)}</span>
              <span class="doctor-row-avail mono-num">${escapeHtml(availLabel)}</span>
            </div>
            <div class="doctor-occupancy-wrap" aria-label="Daily slot occupancy">
              <div class="doctor-occupancy-bar">
                <div class="doctor-occupancy-fill" style="width: ${occupancyPct}%"></div>
              </div>
              <div class="doctor-occupancy-text mono-num">
                <span>${escapeHtml(occupancyLabel)}</span>
                <span>${occupancyPct}%</span>
              </div>
            </div>
          </button>
        `;
      })
      .join('');
  }

  function renderSlotGroup(title, subtitle, slots, doctor, isLunchGroup = false) {
    const buttonsHtml = slots
      .map((slot) => {
        const info = getSlotState(doctor.id, state.selectedDate, slot);
        const isSelected = state.selectedSlot === slot && info.status === 'free';
        const stateClass = isSelected ? 'is-selected' : `is-${info.status}`;
        const statusText = isSelected ? 'Selected' : info.label;

        return `
          <button
            type="button"
            class="slot-btn ${stateClass}"
            data-slot="${slot}"
            ${info.disabled ? 'disabled' : ''}
            aria-pressed="${isSelected ? 'true' : 'false'}"
          >
            <span class="slot-time-row">
              <span class="slot-time-24 mono-num">${slot}</span>
              <span class="slot-time-12 mono-num">${formatTime12(slot)}</span>
            </span>
            <span class="slot-status-text">${escapeHtml(statusText)}</span>
          </button>
        `;
      })
      .join('');

    return `
      <div class="slot-group ${isLunchGroup ? 'slot-group-lunch' : ''}">
        <div class="slot-group-head">
          <h4 class="slot-group-title">${escapeHtml(title)}</h4>
          <span class="slot-group-sub mono-num">${escapeHtml(subtitle)}</span>
        </div>
        <div class="slot-grid ${isLunchGroup ? 'slot-grid-lunch' : ''}">
          ${buttonsHtml}
        </div>
      </div>
    `;
  }

  function renderScheduleStage() {
    renderDatePillStrip();

    const doctor = getDoctorById(state.selectedDoctorId);
    const sunday = isSunday(state.selectedDate);
    const past = isPastDate(state.selectedDate);

    if (state.selectedSlot && doctor) {
      const slotInfo = getSlotState(doctor.id, state.selectedDate, state.selectedSlot);
      if (slotInfo.status !== 'free') {
        state.selectedSlot = null;
      }
    }

    if (doctor) {
      if (el.activeDoctorName) el.activeDoctorName.textContent = doctor.name;
      if (el.activeDoctorMeta) {
        el.activeDoctorMeta.textContent = `${doctor.specialty} · ${doctor.experience} · Consultation ${formatFee(doctor.fee)}`;
      }
    }

    if (el.selectedDateLabel) {
      el.selectedDateLabel.textContent = formatDisplayDate(state.selectedDate);
    }

    const freeCount = doctor ? countFreeSlots(doctor.id, state.selectedDate) : 0;

    if (el.liveAvailabilityDot) {
      el.liveAvailabilityDot.classList.toggle('is-closed', sunday || past || freeCount === 0);
    }

    if (el.activeSlotSummary) {
      if (sunday) {
        el.activeSlotSummary.textContent = 'Closed on Sunday';
      } else if (past) {
        el.activeSlotSummary.textContent = 'Past date selected';
      } else {
        el.activeSlotSummary.textContent = `${freeCount} of ${BOOKABLE_SLOTS_PER_DAY} slots open`;
      }
    }

    if (el.sundayBanner) {
      el.sundayBanner.classList.toggle('is-hidden', !sunday);
    }

    if (el.confirmBookingBtn) {
      el.confirmBookingBtn.disabled = sunday;
    }

    if (el.slotGrid && doctor) {
      el.slotGrid.innerHTML = [
        renderSlotGroup('Morning', '09:00 AM – 01:00 PM', MORNING_SLOTS, doctor, false),
        renderSlotGroup('Lunch Break', '01:00 PM – 02:00 PM (Locked)', LUNCH_TIME_SLOTS, doctor, true),
        renderSlotGroup('Afternoon', '02:00 PM – 05:00 PM', AFTERNOON_SLOTS, doctor, false),
      ].join('');
    }

    renderBookingTicketSummary();
  }

  function renderReturningPatientHint(normalizedPhone) {
    if (!el.returningPatientHint) return;
    if (!/^\d{10}$/.test(normalizedPhone)) {
      el.returningPatientHint.classList.add('is-hidden');
      el.returningPatientHint.innerHTML = '';
      return;
    }

    const activeCount = getActiveAppointments().filter(
      (apt) => normalizePhone(apt.phone) === normalizedPhone
    ).length;

    if (activeCount === 0) {
      el.returningPatientHint.classList.add('is-hidden');
      el.returningPatientHint.innerHTML = '';
      return;
    }

    el.returningPatientHint.innerHTML = `
      <span class="returning-hint-dot" aria-hidden="true"></span>
      <span>Returning patient &middot; ${activeCount} active appointment${activeCount === 1 ? '' : 's'}</span>
    `;
    el.returningPatientHint.classList.remove('is-hidden');
  }

  function renderBookingTicketSummary() {
    const doctor = getDoctorById(state.selectedDoctorId);
    if (el.summaryDoctor) el.summaryDoctor.textContent = doctor ? doctor.name : '—';
    if (el.summaryDate) el.summaryDate.textContent = formatDisplayDate(state.selectedDate);
    if (el.summarySlot) {
      el.summarySlot.textContent = state.selectedSlot
        ? `${state.selectedSlot} (${formatTime12(state.selectedSlot)})`
        : 'Select a slot';
    }
    if (el.summaryFee) el.summaryFee.textContent = doctor ? formatFee(doctor.fee) : '—';

    if (el.patientPhone && el.phoneDigitHint) {
      const normalized = normalizePhone(el.patientPhone.value);
      const valid = /^\d{10}$/.test(normalized);
      el.phoneDigitHint.textContent = `${normalized.length} / 10 digits`;
      el.phoneDigitHint.classList.toggle('is-valid', valid);
      renderReturningPatientHint(normalized);
    }
  }

  function showBookingError(msg, conflictPhone = '') {
    if (!el.bookingError) return;
    if (!msg) {
      el.bookingError.innerHTML = '';
      el.bookingError.classList.add('is-hidden');
      return;
    }

    let actionHtml = '';
    if (conflictPhone) {
      const suggested = findNextAvailableSlot(state.selectedDoctorId, conflictPhone);
      if (suggested) {
        actionHtml = `
          <button
            type="button"
            id="conflict-jump-btn"
            class="btn-secondary-sm conflict-jump-btn"
            data-suggest-date="${escapeHtml(suggested.date)}"
            data-suggest-slot="${escapeHtml(suggested.slot)}"
          >
            Jump to Next Free Slot (${escapeHtml(formatDisplayDate(suggested.date))} &middot; ${escapeHtml(formatTime12(suggested.slot))})
          </button>
        `;
      }
    }

    el.bookingError.innerHTML = `
      <span>${escapeHtml(msg)}</span>
      ${actionHtml}
    `;
    el.bookingError.classList.remove('is-hidden');
  }

  function checkLivePatientConflict() {
    if (!el.patientPhone || !state.selectedSlot) return;
    const normalized = normalizePhone(el.patientPhone.value);
    if (!/^\d{10}$/.test(normalized)) return;

    const conflict = findPatientConflict(normalized, state.selectedDate, state.selectedSlot);
    if (conflict) {
      const conflictDoc = getDoctorById(conflict.doctorId);
      const conflictDocName = conflictDoc ? conflictDoc.name : 'another specialist';
      showBookingError(
        `Double-booking prevented: Patient (${formatPhoneDisplay(normalized)}) already has an appointment with ${conflictDocName} at ${formatTime12(state.selectedSlot)} on ${formatDisplayDate(state.selectedDate)}.`,
        normalized
      );
    }
  }

  function hideBookingReceipt() {
    if (el.bookingReceipt) {
      el.bookingReceipt.classList.add('is-hidden');
    }
  }

  function syncDropdownOptions() {
    if (apptDoctorDropdownCtrl) {
      const filterOptions = [
        { value: 'all', label: 'All Doctors', sub: `${state.doctors.length} specialists` },
        ...state.doctors.map((doc) => ({
          value: doc.id,
          label: doc.name,
          sub: doc.specialty,
        })),
      ];
      apptDoctorDropdownCtrl.setOptions(filterOptions);
    }

    if (rescheduleDoctorDropdownCtrl) {
      const rescheduleOptions = state.doctors.map((doc) => ({
        value: doc.id,
        label: doc.name,
        sub: `${doc.specialty} · ${formatFee(doc.fee)}`,
      }));
      rescheduleDoctorDropdownCtrl.setOptions(rescheduleOptions);
    }
  }

  function initCustomDropdowns() {
    apptDoctorDropdownCtrl = createCustomDropdown(el.apptDoctorDropdown, {
      options: [],
      value: state.apptDoctorFilter,
      onChange: (val) => {
        state.apptDoctorFilter = val;
        renderAppointmentsSection();
      },
    });

    rescheduleDoctorDropdownCtrl = createCustomDropdown(el.rescheduleDoctorDropdown, {
      options: [],
      value: state.doctors[0] ? state.doctors[0].id : '',
      onChange: (val) => {
        state.reschedule.doctorId = val;
        state.reschedule.slot = null;
        showRescheduleError('');
        renderRescheduleSlots();
      },
    });

    syncDropdownOptions();
  }

  function renderAppointmentsSection() {
    if (!el.appointmentsList) return;

    const filtered = getFilteredAppointments();

    if (el.appointmentsFilteredCount) {
      const total = state.appointments.length;
      el.appointmentsFilteredCount.textContent =
        filtered.length === total
          ? `${total} appointment${total === 1 ? '' : 's'}`
          : `${filtered.length} of ${total} appointments`;
    }

    if (filtered.length === 0) {
      const hasAny = state.appointments.length > 0;
      el.appointmentsList.innerHTML = `
        <div class="appointments-empty">
          <h3 class="appointments-empty-title">${hasAny ? 'No matching appointments' : 'No appointments booked yet'}</h3>
          <p class="appointments-empty-copy">
            ${
              hasAny
                ? 'Adjust your search query, doctor filter, or status tab to see other records.'
                : 'Select a doctor and an open 30-minute time slot above to create your first appointment.'
            }
          </p>
          ${
            hasAny
              ? `<button type="button" id="reset-appt-filters-btn" class="btn-secondary-sm">Reset Filters</button>`
              : `<a href="#booking-desk" class="btn-secondary-sm">Go to Booking Desk</a>`
          }
        </div>
      `;
      const resetBtn = document.getElementById('reset-appt-filters-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.apptSearch = '';
          state.apptDoctorFilter = 'all';
          state.apptStatusFilter = 'all';
          if (el.apptSearch) el.apptSearch.value = '';
          if (apptDoctorDropdownCtrl) apptDoctorDropdownCtrl.setValue('all');
          el.statusFilterBtns.forEach((b) =>
            b.classList.toggle('is-active', b.dataset.statusFilter === 'all')
          );
          renderAppointmentsSection();
        });
      }
      return;
    }

    const now = new Date();
    el.appointmentsList.innerHTML = filtered
      .map((apt) => {
        const doc = getDoctorById(apt.doctorId);
        const docName = doc ? doc.name : 'Unknown Doctor';
        const docMeta = doc ? `${doc.specialty} · ${formatFee(doc.fee)}` : '';
        const isCancelled = apt.status === 'cancelled';
        const isPast = !isCancelled && isPastSlot(apt.date, apt.slot, now);

        const statusLabel = isCancelled
          ? 'Cancelled'
          : isPast
            ? 'Confirmed · Completed'
            : 'Confirmed';

        const statusClass = isCancelled ? 'is-cancelled' : isPast ? 'is-past' : '';
        const waUrl = buildWhatsAppUrl(apt, doc);
        const patientNameDisplay = String(apt.patientName || '').trim() || 'Patient';
        const phoneDisplay = formatPhoneDisplay(normalizePhone(apt.phone)) || '—';

        return `
          <article class="appointment-row ${isCancelled ? 'is-cancelled' : ''}">
            <div class="appt-info-grid">
              <div class="appt-id-col">
                <span class="appt-id-stamp mono-num">${escapeHtml(apt.id)}</span>
                <span class="appt-status-label ${statusClass}">${escapeHtml(statusLabel)}</span>
              </div>

              <div class="appt-col">
                <span class="appt-primary">${escapeHtml(patientNameDisplay)}</span>
                <span class="appt-secondary mono-num">${escapeHtml(phoneDisplay)}</span>
              </div>

              <div class="appt-col">
                <span class="appt-primary">${escapeHtml(docName)}</span>
                <span class="appt-secondary">${escapeHtml(docMeta)}</span>
              </div>

              <div class="appt-col">
                <span class="appt-primary mono-num">${escapeHtml(formatDisplayDate(apt.date))}</span>
                <span class="appt-secondary mono-num">${escapeHtml(apt.slot)} &middot; ${escapeHtml(formatTime12(apt.slot))}</span>
              </div>
            </div>

            <div class="appt-actions-bar">
              ${
                isCancelled
                  ? `<span class="appt-secondary">Slot released</span>`
                  : `
                    <div class="appt-actions-group">
                      <a
                        href="${escapeHtml(waUrl)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn-ghost-sm"
                      >
                        Share on WhatsApp
                      </a>
                      <button
                        type="button"
                        class="btn-ghost-sm"
                        data-action="copy"
                        data-id="${escapeHtml(apt.id)}"
                      >
                        Copy Details
                      </button>
                      <button
                        type="button"
                        class="btn-ghost-sm"
                        data-action="ics"
                        data-id="${escapeHtml(apt.id)}"
                      >
                        Calendar .ics
                      </button>
                    </div>
                    <div class="appt-actions-group">
                      <button
                        type="button"
                        class="btn-secondary-sm"
                        data-action="print"
                        data-id="${escapeHtml(apt.id)}"
                      >
                        Print Slip
                      </button>
                      <span class="appt-actions-divider" aria-hidden="true"></span>
                      <button
                        type="button"
                        class="btn-secondary-sm"
                        data-action="reschedule"
                        data-id="${escapeHtml(apt.id)}"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        class="btn-danger-outline"
                        data-action="cancel"
                        data-id="${escapeHtml(apt.id)}"
                      >
                        Cancel
                      </button>
                    </div>
                  `
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderSummaryCounters();
    renderDoctorRoster();
    renderScheduleStage();
    renderAppointmentsSection();
  }

  // ------------------------------------------------------------------------
  // Booking Submission
  // ------------------------------------------------------------------------
  function handleBookingSubmit(event) {
    event.preventDefault();
    hideBookingReceipt();
    showBookingError('');

    const validation = validateBookingRequest({
      doctorId: state.selectedDoctorId,
      date: state.selectedDate,
      slot: state.selectedSlot,
      patientName: el.patientName ? el.patientName.value : '',
      patientPhone: el.patientPhone ? el.patientPhone.value : '',
    });

    if (!validation.valid) {
      showBookingError(validation.error, validation.conflictPhone || '');
      return;
    }

    const newBooking = {
      id: generateBookingId(),
      doctorId: validation.doctor.id,
      date: state.selectedDate,
      slot: state.selectedSlot,
      patientName: String(validation.trimmedName || '').trim(),
      phone: normalizePhone(validation.normalizedPhone),
      fee: Number(validation.doctor.fee) || 0,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    state.appointments.push(newBooking);
    state.lastBookedId = newBooking.id;
    persistAppointments();

    if (el.ticketIdStamp) el.ticketIdStamp.textContent = newBooking.id;
    if (el.receiptDetails) {
      el.receiptDetails.textContent = `${newBooking.id} — ${newBooking.patientName} with ${validation.doctor.name} on ${formatDisplayDate(newBooking.date)} at ${formatTime12(newBooking.slot)}.`;
    }
    if (el.receiptWhatsappLink) {
      el.receiptWhatsappLink.href = buildWhatsAppUrl(newBooking, validation.doctor);
    }
    if (el.bookingReceipt) {
      el.bookingReceipt.classList.remove('is-hidden');
    }

    state.selectedSlot = null;
    if (el.patientName) el.patientName.value = '';
    if (el.patientPhone) el.patientPhone.value = '';

    renderAll();

    showToast({
      title: `Booked · ${newBooking.id}`,
      message: `${newBooking.patientName} scheduled with ${validation.doctor.name} at ${formatTime12(newBooking.slot)}.`,
      type: 'success',
    });
  }

  // ------------------------------------------------------------------------
  // Add New Doctor Modal Flow
  // ------------------------------------------------------------------------
  function showAddDoctorError(msg) {
    if (!el.addDoctorError) return;
    if (!msg) {
      el.addDoctorError.textContent = '';
      el.addDoctorError.classList.add('is-hidden');
    } else {
      el.addDoctorError.textContent = msg;
      el.addDoctorError.classList.remove('is-hidden');
    }
  }

  function openAddDoctorModal() {
    if (!el.addDoctorModal) return;
    closeAllCustomDropdowns();
    if (el.addDoctorForm) el.addDoctorForm.reset();
    showAddDoctorError('');
    el.addDoctorModal.classList.remove('is-hidden');
    el.addDoctorModal.setAttribute('aria-hidden', 'false');
    if (el.newDoctorName) el.newDoctorName.focus();
  }

  function closeAddDoctorModal() {
    if (!el.addDoctorModal) return;
    el.addDoctorModal.classList.add('is-hidden');
    el.addDoctorModal.setAttribute('aria-hidden', 'true');
  }

  function handleAddDoctorSubmit(event) {
    event.preventDefault();
    showAddDoctorError('');

    const rawName = el.newDoctorName ? el.newDoctorName.value.trim() : '';
    const rawSpecialty = el.newDoctorSpecialty ? el.newDoctorSpecialty.value.trim() : '';
    const rawExperience = el.newDoctorExperience ? el.newDoctorExperience.value.trim() : '';
    const rawFee = el.newDoctorFee ? Number(el.newDoctorFee.value) : NaN;

    if (rawName.length < 3) {
      showAddDoctorError('Please enter the doctor’s full name (at least 3 characters).');
      return;
    }
    if (rawSpecialty.length < 2) {
      showAddDoctorError('Please enter the medical specialty.');
      return;
    }
    if (rawExperience.length < 1) {
      showAddDoctorError('Please enter years of experience (e.g. 10 yrs exp).');
      return;
    }
    if (!Number.isFinite(rawFee) || rawFee < 100 || rawFee > 50000) {
      showAddDoctorError('Please enter a consultation fee between ₹100 and ₹50,000.');
      return;
    }

    const formattedName = /^dr\.?\s/i.test(rawName) ? rawName : `Dr. ${rawName}`;
    const formattedExp = /^\d+$/.test(rawExperience)
      ? `${rawExperience} yrs exp`
      : rawExperience;

    const slug = formattedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 18);
    const id = `doc-${slug || 'specialist'}-${Math.floor(100 + Math.random() * 900)}`;

    const newDoctor = {
      id,
      name: formattedName,
      specialty: rawSpecialty,
      fee: Math.round(rawFee),
      experience: formattedExp,
    };

    state.doctors.push(newDoctor);
    writeStorage(STORAGE_KEYS.DOCTORS, state.doctors);

    state.selectedDoctorId = newDoctor.id;
    state.selectedSlot = null;
    writeStringStorage(STORAGE_KEYS.SELECTED_DOCTOR, newDoctor.id);

    syncDropdownOptions();
    renderCoverMarquee();
    closeAddDoctorModal();
    renderAll();

    showToast({
      title: 'Specialist Added',
      message: `${newDoctor.name} (${newDoctor.specialty}) added to roster.`,
      type: 'success',
    });
  }

  // ------------------------------------------------------------------------
  // Cancel Modal Flow
  // ------------------------------------------------------------------------
  function openCancelModal(appointmentId) {
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt || apt.status === 'cancelled' || !el.cancelModal) return;

    closeAllCustomDropdowns();
    state.pendingCancelId = appointmentId;
    const doc = getDoctorById(apt.doctorId);

    if (el.cancelModalSummary) {
      el.cancelModalSummary.innerHTML = `
        <div class="summary-kv">
          <span class="summary-kv-label">Booking ID</span>
          <span class="summary-kv-val mono-num">${escapeHtml(apt.id)}</span>
        </div>
        <div class="summary-kv">
          <span class="summary-kv-label">Patient</span>
          <span class="summary-kv-val">${escapeHtml(apt.patientName)}</span>
        </div>
        <div class="summary-kv">
          <span class="summary-kv-label">Doctor</span>
          <span class="summary-kv-val">${escapeHtml(doc ? doc.name : 'Unknown')}</span>
        </div>
        <div class="summary-kv">
          <span class="summary-kv-label">Schedule</span>
          <span class="summary-kv-val mono-num">${escapeHtml(formatDisplayDate(apt.date))} &middot; ${escapeHtml(formatTime12(apt.slot))}</span>
        </div>
      `;
    }

    el.cancelModal.classList.remove('is-hidden');
    el.cancelModal.setAttribute('aria-hidden', 'false');
    if (el.cancelModalConfirm) el.cancelModalConfirm.focus();
  }

  function closeCancelModal() {
    if (!el.cancelModal) return;
    state.pendingCancelId = null;
    el.cancelModal.classList.add('is-hidden');
    el.cancelModal.setAttribute('aria-hidden', 'true');
  }

  function confirmCancellation() {
    if (!state.pendingCancelId) return;
    const apt = state.appointments.find((a) => a.id === state.pendingCancelId);
    if (!apt) {
      closeCancelModal();
      return;
    }

    apt.patientName = String(apt.patientName || '').trim() || 'Patient';
    apt.phone = normalizePhone(apt.phone);
    apt.status = 'cancelled';
    apt.cancelledAt = new Date().toISOString();
    persistAppointments();

    const doc = getDoctorById(apt.doctorId);
    closeCancelModal();
    renderAll();

    showToast({
      title: `Cancelled · ${apt.id}`,
      message: `${formatTime12(apt.slot)} on ${formatDisplayDate(apt.date)} with ${doc ? doc.name : 'doctor'} is now free.`,
      type: 'info',
    });
  }

  // ------------------------------------------------------------------------
  // Reschedule Modal Flow
  // ------------------------------------------------------------------------
  function showRescheduleError(msg) {
    if (!el.rescheduleError) return;
    if (!msg) {
      el.rescheduleError.textContent = '';
      el.rescheduleError.classList.add('is-hidden');
    } else {
      el.rescheduleError.textContent = msg;
      el.rescheduleError.classList.remove('is-hidden');
    }
  }

  function updateReschedulePhoneHint() {
    if (!el.reschedulePhone || !el.reschedulePhoneHint) return;
    const digits = normalizePhone(el.reschedulePhone.value);
    const valid = /^\d{10}$/.test(digits);
    el.reschedulePhoneHint.textContent = `${digits.length} / 10 digits`;
    el.reschedulePhoneHint.classList.toggle('is-valid', valid);
  }

  function renderRescheduleSlots() {
    const apt = state.appointments.find((a) => a.id === state.reschedule.appointmentId);
    if (!apt || !el.rescheduleSlotGrid) return;

    const { doctorId, date, slot: selectedRescheduleSlot } = state.reschedule;
    const sunday = isSunday(date);

    if (el.rescheduleSundayBanner) {
      el.rescheduleSundayBanner.classList.toggle('is-hidden', !sunday);
    }

    if (el.rescheduleConfirmBtn) {
      el.rescheduleConfirmBtn.disabled = sunday;
    }

    if (selectedRescheduleSlot) {
      const checkState = getSlotState(doctorId, date, selectedRescheduleSlot, apt.id);
      if (checkState.status !== 'free') {
        state.reschedule.slot = null;
      }
    }

    el.rescheduleSlotGrid.innerHTML = TIME_SLOTS.map((slot) => {
      const info = getSlotState(doctorId, date, slot, apt.id);
      const isCurrentOriginal =
        apt.doctorId === doctorId && apt.date === date && apt.slot === slot;
      const isSelected = state.reschedule.slot === slot && info.status === 'free';
      const stateClass = isSelected ? 'is-selected' : `is-${info.status}`;
      const statusText = isSelected
        ? 'Selected'
        : isCurrentOriginal && info.status === 'free'
          ? 'Current'
          : info.label;

      return `
        <button
          type="button"
          class="slot-btn ${stateClass}"
          data-reschedule-slot="${slot}"
          ${info.disabled ? 'disabled' : ''}
          aria-pressed="${isSelected ? 'true' : 'false'}"
        >
          <span class="slot-time-row">
            <span class="slot-time-24 mono-num">${slot}</span>
            <span class="slot-time-12 mono-num">${formatTime12(slot)}</span>
          </span>
          <span class="slot-status-text">${escapeHtml(statusText)}</span>
        </button>
      `;
    }).join('');
  }

  function openRescheduleModal(appointmentId) {
    const apt = state.appointments.find((a) => a.id === appointmentId);
    if (!apt || apt.status === 'cancelled' || !el.rescheduleModal) return;

    closeAllCustomDropdowns();
    const doc = getDoctorById(apt.doctorId);
    const todayStr = getTodayDateStr();
    const initialDate = apt.date >= todayStr ? apt.date : todayStr;
    const cleanPhone = normalizePhone(apt.phone);

    state.reschedule = {
      appointmentId: apt.id,
      doctorId: apt.doctorId,
      date: initialDate,
      phone: cleanPhone,
      slot: null,
    };

    if (el.rescheduleCurrentInfo) {
      el.rescheduleCurrentInfo.innerHTML = `
        <div class="summary-kv">
          <span class="summary-kv-label">Booking ID</span>
          <span class="summary-kv-val mono-num">${escapeHtml(apt.id)}</span>
        </div>
        <div class="summary-kv">
          <span class="summary-kv-label">Patient</span>
          <span class="summary-kv-val">${escapeHtml(apt.patientName)} (${escapeHtml(formatPhoneDisplay(apt.phone))})</span>
        </div>
        <div class="summary-kv">
          <span class="summary-kv-label">Current Doctor</span>
          <span class="summary-kv-val">${escapeHtml(doc ? doc.name : 'Unknown')}</span>
        </div>
        <div class="summary-kv">
          <span class="summary-kv-label">Current Schedule</span>
          <span class="summary-kv-val mono-num">${escapeHtml(formatDisplayDate(apt.date))} &middot; ${escapeHtml(formatTime12(apt.slot))}</span>
        </div>
      `;
    }

    if (rescheduleDoctorDropdownCtrl) {
      rescheduleDoctorDropdownCtrl.setValue(state.reschedule.doctorId);
    }

    if (el.rescheduleDate) {
      el.rescheduleDate.min = todayStr;
      el.rescheduleDate.value = state.reschedule.date;
    }

    if (el.reschedulePhone) {
      el.reschedulePhone.value = cleanPhone;
      updateReschedulePhoneHint();
    }

    showRescheduleError('');
    renderRescheduleSlots();

    el.rescheduleModal.classList.remove('is-hidden');
    el.rescheduleModal.setAttribute('aria-hidden', 'false');
    const triggerBtn = el.rescheduleDoctorDropdown
      ? el.rescheduleDoctorDropdown.querySelector('.custom-select-trigger')
      : null;
    if (triggerBtn) triggerBtn.focus();
  }

  function closeRescheduleModal() {
    if (!el.rescheduleModal) return;
    closeAllCustomDropdowns();
    state.reschedule.appointmentId = null;
    state.reschedule.slot = null;
    el.rescheduleModal.classList.add('is-hidden');
    el.rescheduleModal.setAttribute('aria-hidden', 'true');
  }

  function handleRescheduleSubmit(event) {
    event.preventDefault();
    showRescheduleError('');

    const apt = state.appointments.find((a) => a.id === state.reschedule.appointmentId);
    if (!apt) {
      closeRescheduleModal();
      return;
    }

    const { doctorId, date, slot } = state.reschedule;
    const updatedPhone = el.reschedulePhone ? enforceTenDigitInput(el.reschedulePhone) : apt.phone;

    if (
      apt.doctorId === doctorId &&
      apt.date === date &&
      apt.slot === slot &&
      apt.phone === updatedPhone
    ) {
      showRescheduleError('Please choose a different doctor, date, time slot, or phone to update.');
      return;
    }

    const validation = validateBookingRequest({
      doctorId,
      date,
      slot,
      patientName: apt.patientName,
      patientPhone: updatedPhone,
      excludeAppointmentId: apt.id,
    });

    if (!validation.valid) {
      showRescheduleError(validation.error);
      return;
    }

    apt.doctorId = validation.doctor.id;
    apt.fee = Number(validation.doctor.fee) || 0;
    apt.date = date;
    apt.slot = slot;
    apt.patientName = String(apt.patientName || '').trim() || 'Patient';
    apt.phone = normalizePhone(validation.normalizedPhone);
    apt.updatedAt = new Date().toISOString();

    persistAppointments();
    closeRescheduleModal();
    renderAll();

    showToast({
      title: `Rescheduled · ${apt.id}`,
      message: `Moved to ${validation.doctor.name} on ${formatDisplayDate(apt.date)} at ${formatTime12(apt.slot)}.`,
      type: 'success',
    });
  }

  // ------------------------------------------------------------------------
  // Event Listeners
  // ------------------------------------------------------------------------
  function bindEvents() {
    window.addEventListener('afterprint', cleanupPrintState);
    window.addEventListener('focus', () => {
      if (document.body.classList.contains('printing-slip')) {
        window.setTimeout(cleanupPrintState, 150);
      }
    });

    if (el.launchBtn) {
      el.launchBtn.addEventListener('click', openWorkspace);
    }

    if (el.backToCoverBtn) {
      el.backToCoverBtn.addEventListener('click', returnToCover);
    }

    if (el.coverThemeToggle) {
      el.coverThemeToggle.addEventListener('click', toggleTheme);
    }

    if (el.themeToggleBtn) {
      el.themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // Cover Interactive Walkthrough
    el.walkthroughSteps.forEach((btn, idx) => {
      btn.addEventListener('click', () => setWalkthroughStep(idx));
      btn.addEventListener('mouseenter', () => setWalkthroughStep(idx));
    });

    if (el.walkthroughNextBtn) {
      el.walkthroughNextBtn.addEventListener('click', () => {
        setWalkthroughStep(state.walkthroughIndex + 1);
      });
    }

    // Topbar Sliding Underline & Tab Persistence
    if (el.navBookingDesk && el.navAppointments) {
      el.navBookingDesk.addEventListener('click', () => {
        setActiveTab('booking-desk', false);
      });
      el.navAppointments.addEventListener('click', () => {
        setActiveTab('appointments', false);
      });
    }

    window.addEventListener('resize', updateNavUnderline);

    // Close custom dropdowns when clicking outside
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.custom-select')) {
        closeAllCustomDropdowns();
      }
    });

    // Add Doctor Modal
    if (el.addDoctorBtn) {
      el.addDoctorBtn.addEventListener('click', openAddDoctorModal);
    }
    if (el.addDoctorModalClose) {
      el.addDoctorModalClose.addEventListener('click', closeAddDoctorModal);
    }
    if (el.addDoctorCancelBtn) {
      el.addDoctorCancelBtn.addEventListener('click', closeAddDoctorModal);
    }
    if (el.addDoctorModal) {
      el.addDoctorModal.addEventListener('click', (e) => {
        if (e.target === el.addDoctorModal) closeAddDoctorModal();
      });
    }
    if (el.addDoctorForm) {
      el.addDoctorForm.addEventListener('submit', handleAddDoctorSubmit);
    }

    // Doctor search & selection
    if (el.doctorSearch) {
      el.doctorSearch.addEventListener('input', (e) => {
        state.doctorSearch = e.target.value;
        renderDoctorRoster();
      });
    }

    if (el.clearDoctorSearch) {
      el.clearDoctorSearch.addEventListener('click', () => {
        state.doctorSearch = '';
        if (el.doctorSearch) el.doctorSearch.value = '';
        renderDoctorRoster();
      });
    }

    if (el.doctorList) {
      el.doctorList.addEventListener('click', (e) => {
        const row = e.target.closest('.doctor-row');
        if (!row) return;
        const docId = row.dataset.doctorId;
        if (!docId) return;
        state.selectedDoctorId = docId;
        state.selectedSlot = null;
        writeStringStorage(STORAGE_KEYS.SELECTED_DOCTOR, docId);
        showBookingError('');
        hideBookingReceipt();
        renderDoctorRoster();
        renderScheduleStage();
      });
    }

    // Horizontal Pill Date Strip Controls
    if (el.datePrevWeekBtn) {
      el.datePrevWeekBtn.addEventListener('click', () => {
        const minWeekStart = getMondayOfWeek(getTodayDateStr());
        const prev = getOffsetDateStr(-7, state.dateStripStart);
        state.dateStripStart = prev < minWeekStart ? minWeekStart : prev;
        renderDatePillStrip();
      });
    }

    if (el.dateNextWeekBtn) {
      el.dateNextWeekBtn.addEventListener('click', () => {
        state.dateStripStart = getOffsetDateStr(7, state.dateStripStart);
        renderDatePillStrip();
      });
    }

    if (el.datePillStrip) {
      el.datePillStrip.addEventListener('click', (e) => {
        const pill = e.target.closest('.date-pill');
        if (!pill || pill.disabled) return;
        const dateStr = pill.dataset.date;
        if (!dateStr || isPastDate(dateStr)) return;

        setSelectedDate(dateStr);
        state.selectedSlot = null;
        showBookingError('');
        hideBookingReceipt();
        renderDoctorRoster();
        renderScheduleStage();

        if (isSunday(dateStr)) {
          showToast({
            title: 'Closed on Sundays',
            message: 'Clinic operates Mon–Sat. Select another day or click Jump to Monday.',
            type: 'info',
          });
        }
      });
    }

    if (el.dateTodayBtn) {
      el.dateTodayBtn.addEventListener('click', () => {
        setSelectedDate(getTodayDateStr());
        state.selectedSlot = null;
        showBookingError('');
        hideBookingReceipt();
        renderDoctorRoster();
        renderScheduleStage();
      });
    }

    if (el.dateTomorrowBtn) {
      el.dateTomorrowBtn.addEventListener('click', () => {
        setSelectedDate(getOffsetDateStr(1));
        state.selectedSlot = null;
        showBookingError('');
        hideBookingReceipt();
        renderDoctorRoster();
        renderScheduleStage();
      });
    }

    if (el.nextAvailableBtn) {
      el.nextAvailableBtn.addEventListener('click', () => {
        const doc = getDoctorById(state.selectedDoctorId);
        if (!doc) return;
        const phoneVal = el.patientPhone ? el.patientPhone.value : '';
        const nextSlot = findNextAvailableSlot(doc.id, phoneVal);
        if (!nextSlot) {
          showBookingError(`No free slots found for ${doc.name} within the next 60 days.`);
          return;
        }
        setSelectedDate(nextSlot.date);
        state.selectedSlot = nextSlot.slot;
        showBookingError('');
        hideBookingReceipt();
        if (el.ticketIdStamp) el.ticketIdStamp.textContent = 'PENDING';
        renderDoctorRoster();
        renderScheduleStage();
        showToast({
          title: 'Next Available Slot',
          message: `${doc.name} — ${formatDisplayDate(nextSlot.date)} at ${formatTime12(nextSlot.slot)}.`,
          type: 'info',
        });
      });
    }

    if (el.jumpMondayBtn) {
      el.jumpMondayBtn.addEventListener('click', () => {
        setSelectedDate(getNextMondayStr(state.selectedDate));
        state.selectedSlot = null;
        showBookingError('');
        renderDoctorRoster();
        renderScheduleStage();
      });
    }

    // Slot grid selection
    if (el.slotGrid) {
      el.slotGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.slot-btn');
        if (!btn || btn.disabled) return;
        const slot = btn.dataset.slot;
        if (!slot) return;

        state.selectedSlot = state.selectedSlot === slot ? null : slot;
        showBookingError('');
        hideBookingReceipt();
        if (el.ticketIdStamp) el.ticketIdStamp.textContent = 'PENDING';
        renderScheduleStage();
        checkLivePatientConflict();
      });
    }

    // Smart Conflict Auto-Suggest Jump Button
    if (el.bookingError) {
      el.bookingError.addEventListener('click', (e) => {
        const jumpBtn = e.target.closest('#conflict-jump-btn');
        if (!jumpBtn) return;
        const targetDate = jumpBtn.dataset.suggestDate;
        const targetSlot = jumpBtn.dataset.suggestSlot;
        if (!targetDate || !targetSlot) return;

        setSelectedDate(targetDate);
        state.selectedSlot = targetSlot;
        showBookingError('');
        hideBookingReceipt();
        if (el.ticketIdStamp) el.ticketIdStamp.textContent = 'PENDING';
        renderDoctorRoster();
        renderScheduleStage();
        showToast({
          title: 'Jumped to Free Slot',
          message: `Selected ${formatDisplayDate(targetDate)} at ${formatTime12(targetSlot)}.`,
          type: 'success',
        });
      });
    }

    // Strict 10-digit Phone Cap in Booking Form
    if (el.patientPhone) {
      el.patientPhone.addEventListener('input', () => {
        enforceTenDigitInput(el.patientPhone);
        showBookingError('');
        renderBookingTicketSummary();
        checkLivePatientConflict();
      });
    }

    if (el.patientName) {
      el.patientName.addEventListener('input', () => {
        showBookingError('');
      });
    }

    // Confirmation Receipt Actions
    if (el.receiptPrintBtn) {
      el.receiptPrintBtn.addEventListener('click', () => {
        if (state.lastBookedId) {
          printAppointmentSlip(state.lastBookedId);
        }
      });
    }

    if (el.receiptCopyBtn) {
      el.receiptCopyBtn.addEventListener('click', () => {
        if (state.lastBookedId) {
          copyAppointmentDetails(state.lastBookedId);
        }
      });
    }

    if (el.receiptIcsBtn) {
      el.receiptIcsBtn.addEventListener('click', () => {
        if (state.lastBookedId) {
          downloadAppointmentIcs(state.lastBookedId);
        }
      });
    }

    if (el.clearSlotBtn) {
      el.clearSlotBtn.addEventListener('click', () => {
        state.selectedSlot = null;
        if (el.patientName) el.patientName.value = '';
        if (el.patientPhone) el.patientPhone.value = '';
        if (el.ticketIdStamp) el.ticketIdStamp.textContent = 'PENDING';
        showBookingError('');
        hideBookingReceipt();
        renderScheduleStage();
      });
    }

    if (el.bookingForm) {
      el.bookingForm.addEventListener('submit', handleBookingSubmit);
    }

    // Appointments filters & Export CSV
    if (el.apptSearch) {
      el.apptSearch.addEventListener('input', (e) => {
        state.apptSearch = e.target.value;
        renderAppointmentsSection();
      });
    }

    el.statusFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const status = btn.dataset.statusFilter || 'all';
        state.apptStatusFilter = status;
        el.statusFilterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        renderAppointmentsSection();
      });
    });

    if (el.exportCsvBtn) {
      el.exportCsvBtn.addEventListener('click', exportAppointmentsCsv);
    }

    if (el.appointmentsList) {
      el.appointmentsList.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        if (!id) return;
        if (action === 'cancel') {
          openCancelModal(id);
        } else if (action === 'reschedule') {
          openRescheduleModal(id);
        } else if (action === 'print') {
          printAppointmentSlip(id);
        } else if (action === 'copy') {
          copyAppointmentDetails(id);
        } else if (action === 'ics') {
          downloadAppointmentIcs(id);
        }
      });
    }

    // Cancel Modal listeners
    if (el.cancelModalClose) el.cancelModalClose.addEventListener('click', closeCancelModal);
    if (el.cancelModalKeep) el.cancelModalKeep.addEventListener('click', closeCancelModal);
    if (el.cancelModalConfirm) el.cancelModalConfirm.addEventListener('click', confirmCancellation);
    if (el.cancelModal) {
      el.cancelModal.addEventListener('click', (e) => {
        if (e.target === el.cancelModal) closeCancelModal();
      });
    }

    // Reschedule Modal listeners
    if (el.rescheduleModalClose) {
      el.rescheduleModalClose.addEventListener('click', closeRescheduleModal);
    }
    if (el.rescheduleCancelBtn) {
      el.rescheduleCancelBtn.addEventListener('click', closeRescheduleModal);
    }
    if (el.rescheduleModal) {
      el.rescheduleModal.addEventListener('click', (e) => {
        if (e.target === el.rescheduleModal) closeRescheduleModal();
      });
    }
    if (el.rescheduleDate) {
      el.rescheduleDate.addEventListener('change', (e) => {
        state.reschedule.date = e.target.value || getTodayDateStr();
        state.reschedule.slot = null;
        showRescheduleError('');
        renderRescheduleSlots();
      });
    }
    if (el.reschedulePhone) {
      el.reschedulePhone.addEventListener('input', () => {
        state.reschedule.phone = enforceTenDigitInput(el.reschedulePhone);
        showRescheduleError('');
        updateReschedulePhoneHint();
      });
    }
    if (el.rescheduleSlotGrid) {
      el.rescheduleSlotGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.slot-btn');
        if (!btn || btn.disabled) return;
        const slot = btn.dataset.rescheduleSlot;
        if (!slot) return;
        state.reschedule.slot = state.reschedule.slot === slot ? null : slot;
        showRescheduleError('');
        renderRescheduleSlots();
      });
    }
    if (el.rescheduleForm) {
      el.rescheduleForm.addEventListener('submit', handleRescheduleSubmit);
    }

    // Escape closes open custom dropdown first, otherwise active modal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const openDropdown = customDropdowns.find((dd) => dd.isOpen());
      if (openDropdown) {
        openDropdown.close();
        return;
      }
      if (el.addDoctorModal && !el.addDoctorModal.classList.contains('is-hidden')) {
        closeAddDoctorModal();
      } else if (el.cancelModal && !el.cancelModal.classList.contains('is-hidden')) {
        closeCancelModal();
      } else if (el.rescheduleModal && !el.rescheduleModal.classList.contains('is-hidden')) {
        closeRescheduleModal();
      }
    });
  }

  // ------------------------------------------------------------------------
  // Initialization
  // ------------------------------------------------------------------------
  function init() {
    applyTheme(state.theme, false);
    initCustomDropdowns();
    renderCoverMarquee();
    setWalkthroughStep(0);
    updateCoverClockAndStatus();
    bindEvents();

    // Restore persisted view on reload ("scheduler" vs "cover") without overwriting localStorage
    if (state.view === 'scheduler') {
      showWorkspaceImmediate();
    } else {
      renderAll();
    }

    // Update cover live clock & clinic status every second
    window.setInterval(updateCoverClockAndStatus, 1000);

    // Keep live past-slot blocking & counters synced with local clock every 30s
    window.setInterval(() => {
      renderSummaryCounters();
      renderDoctorRoster();
      renderScheduleStage();
      if (state.reschedule.appointmentId) {
        renderRescheduleSlots();
      }
    }, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
