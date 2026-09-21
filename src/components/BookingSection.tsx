import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";

const timeSlots = [
  "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
  "16:00", "16:30", "17:00",
];

const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

const BookingSection = () => {
  const { toast } = useToast();
  const { t } = useLanguage();
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<number | null>(null);
  const [selectedServiceIdx, setSelectedServiceIdx] = useState<number | null>(null);

  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const staff = t.booking.staff;
  const serviceOptions = t.services.items.map((s) => s.name);

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth);
  const monthName = t.booking.months[currentMonth];

  const prevMonth = () => {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear(currentYear - 1); }
    else setCurrentMonth(currentMonth - 1);
  };

  const nextMonth = () => {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear(currentYear + 1); }
    else setCurrentMonth(currentMonth + 1);
  };

  const isPast = (day: number) => {
    const d = new Date(currentYear, currentMonth, day);
    const tday = new Date(); tday.setHours(0, 0, 0, 0);
    return d < tday;
  };

  const allSelected =
    selectedServiceIdx !== null && selectedStaff && selectedDay && selectedTime;

  const serviceName = selectedServiceIdx !== null ? serviceOptions[selectedServiceIdx] : "";
  const staffName = staff.find((s) => s.id === selectedStaff)?.name ?? "";
  const dateLabel = `${selectedDay} ${monthName} ${currentYear}`;

  const handleConfirm = () => {
    if (!contactName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
      toast({ title: t.booking.errorFields, variant: "destructive" });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(contactEmail.trim())) {
      toast({ title: t.booking.errorEmail, variant: "destructive" });
      return;
    }

    toast({
      title: t.booking.successTitle,
      description: t.booking.successBody(
        serviceName,
        staffName,
        dateLabel,
        selectedTime!,
        contactEmail.trim(),
      ),
    });

    setSelectedServiceIdx(null);
    setSelectedStaff(null);
    setSelectedDay(null);
    setSelectedTime(null);
    setContactName("");
    setContactEmail("");
    setContactPhone("");
  };

  return (
    <section id="booking" className="py-24 section-padding bg-primary">
      <div className="max-w-[800px] mx-auto">
        <h2 className="font-display text-primary-foreground text-5xl md:text-7xl uppercase tracking-tight text-center">
          {t.booking.title}
        </h2>
        <p className="font-body text-primary-foreground/60 mt-4 text-center">
          {t.booking.subtitle}
        </p>

        {/* Service Selection */}
        <div className="mt-12">
          <label className="font-body text-primary-foreground/60 text-xs uppercase tracking-widest">
            {t.booking.service}
          </label>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-3">
            {serviceOptions.map((s, i) => (
              <button
                key={s}
                onClick={() => setSelectedServiceIdx(i)}
                className={`font-body text-sm py-3 px-4 border transition-colors duration-200 ${
                  selectedServiceIdx === i
                    ? "bg-accent text-accent-foreground border-accent"
                    : "border-primary-foreground/20 text-primary-foreground/70 hover:border-primary-foreground/40"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Staff Selection */}
        <div className="mt-10">
          <label className="font-body text-primary-foreground/60 text-xs uppercase tracking-widest">
            {t.booking.barber}
          </label>
          <div className="flex gap-3 mt-3">
            {staff.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedStaff(s.id)}
                className={`flex-1 py-4 px-4 border text-center transition-colors duration-200 ${
                  selectedStaff === s.id
                    ? "bg-accent text-accent-foreground border-accent"
                    : "border-primary-foreground/20 text-primary-foreground/70 hover:border-primary-foreground/40"
                }`}
              >
                <span className="font-display text-lg block">{s.name}</span>
                <span className="font-body text-xs opacity-60">{s.role}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Calendar */}
        <div className="mt-10">
          <div className="flex items-center justify-between mb-4">
            <button onClick={prevMonth} className="text-primary-foreground/60 hover:text-primary-foreground">
              <ChevronLeft size={20} />
            </button>
            <span className="font-display text-primary-foreground text-2xl uppercase tracking-wider">
              {monthName} {currentYear}
            </span>
            <button onClick={nextMonth} className="text-primary-foreground/60 hover:text-primary-foreground">
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {t.booking.weekdays.map((d) => (
              <div key={d} className="font-body text-primary-foreground/40 text-xs text-center py-2 uppercase">
                {d}
              </div>
            ))}
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const past = isPast(day);
              const selected = selectedDay === day;
              return (
                <button
                  key={day}
                  disabled={past}
                  onClick={() => setSelectedDay(day)}
                  className={`font-body text-sm py-3 text-center transition-colors duration-200 ${
                    past
                      ? "text-primary-foreground/20 cursor-not-allowed"
                      : selected
                      ? "bg-accent text-accent-foreground"
                      : "text-primary-foreground/70 hover:bg-primary-foreground/10"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Slots */}
        {selectedDay && (
          <div className="mt-10 animate-fade-in">
            <label className="font-body text-primary-foreground/60 text-xs uppercase tracking-widest">
              {t.booking.time}
            </label>
            <div className="grid grid-cols-3 md:grid-cols-5 gap-2 mt-3">
              {timeSlots.map((slot) => (
                <button
                  key={slot}
                  onClick={() => setSelectedTime(slot)}
                  className={`font-body text-sm py-3 border transition-colors duration-200 ${
                    selectedTime === slot
                      ? "bg-accent text-accent-foreground border-accent"
                      : "border-primary-foreground/20 text-primary-foreground/70 hover:border-primary-foreground/40"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Contact Details & Confirm */}
        {allSelected && (
          <div className="mt-12 animate-fade-in">
            <label className="font-body text-primary-foreground/60 text-xs uppercase tracking-widest">
              {t.booking.yourDetails}
            </label>
            <div className="grid md:grid-cols-3 gap-3 mt-3">
              <input
                type="text"
                placeholder={t.booking.name}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                maxLength={100}
                className="font-body text-sm py-3 px-4 bg-transparent border border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-accent focus:outline-none transition-colors"
              />
              <input
                type="email"
                placeholder={t.booking.email}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                maxLength={255}
                className="font-body text-sm py-3 px-4 bg-transparent border border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-accent focus:outline-none transition-colors"
              />
              <input
                type="tel"
                placeholder={t.booking.phone}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                maxLength={20}
                className="font-body text-sm py-3 px-4 bg-transparent border border-primary-foreground/20 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-accent focus:outline-none transition-colors"
              />
            </div>

            <button
              onClick={handleConfirm}
              className="w-full mt-6 bg-accent text-accent-foreground font-body font-semibold text-sm uppercase tracking-widest py-4 hover:opacity-90 transition-opacity duration-200"
            >
              {t.booking.confirm}
            </button>
            <p className="font-body text-primary-foreground/40 text-xs text-center mt-3">
              {t.booking.summary(serviceName, staffName, dateLabel, selectedTime!)}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

export default BookingSection;
