import type {
  ChildRecord,
  FollowUp,
  HashbackSettings,
  MpesaSettings,
  Operator,
  Parent,
  Payment,
  PaymentStatus,
  PeriodTotals,
  Route,
  SmsLogWithRecipient,
  Vehicle,
} from "@/types";

const createdAt = "2025-01-15T09:00:00+03:00";
const updatedAt = "2026-11-20T10:00:00+03:00";

export const operator: Operator = {
  id: "op_001",
  authUserId: "auth_001",
  businessName: "Baraka Shuttle & School Services",
  ownerName: "Peter Mwangi",
  phone: "+254 712 345 678",
  email: "peter@barakashuttle.co.ke",
  county: "Nairobi",
  createdAt: "2024-01-12T09:00:00+03:00",
  updatedAt: "2026-12-01T08:30:00+03:00",
};

export const routes: Route[] = [
  {
    id: "route_1",
    operatorId: operator.id,
    name: "Westlands - Parklands",
    stops: ["Westlands", "Parklands", "Highridge"],
    vehicleId: "veh_1",
    createdAt,
    updatedAt,
  },
  {
    id: "route_2",
    operatorId: operator.id,
    name: "Karen - Langata",
    stops: ["Karen", "Langata", "Southlands"],
    vehicleId: "veh_2",
    createdAt,
    updatedAt,
  },
  {
    id: "route_3",
    operatorId: operator.id,
    name: "Eastleigh - Kasarani",
    stops: ["Eastleigh", "Pangani", "Kasarani"],
    vehicleId: "veh_3",
    createdAt,
    updatedAt,
  },
  {
    id: "route_4",
    operatorId: operator.id,
    name: "Kilimani - Lavington",
    stops: ["Kilimani", "Lavington", "Kileleshwa"],
    vehicleId: "veh_1",
    createdAt,
    updatedAt,
  },
  {
    id: "route_5",
    operatorId: operator.id,
    name: "Donholm - Embakasi",
    stops: ["Donholm", "Umoja", "Embakasi"],
    vehicleId: "veh_2",
    createdAt,
    updatedAt,
  },
];

export const vehicles: Vehicle[] = [
  {
    id: "veh_1",
    operatorId: operator.id,
    registration: "KDA 482P",
    capacity: 14,
    driverName: "Samuel Kariuki",
    driverPhone: "+254 722 118 340",
    createdAt,
    updatedAt,
  },
  {
    id: "veh_2",
    operatorId: operator.id,
    registration: "KCX 913T",
    capacity: 9,
    driverName: "Joseph Mutiso",
    driverPhone: "+254 733 905 221",
    createdAt,
    updatedAt,
  },
  {
    id: "veh_3",
    operatorId: operator.id,
    registration: "KBS 204M",
    capacity: 14,
    driverName: "Hassan Aden",
    driverPhone: "+254 701 442 876",
    createdAt,
    updatedAt,
  },
];

function makeParent(id: string, fullName: string, phone: string, email: string | null): Parent {
  return {
    id,
    operatorId: operator.id,
    fullName,
    phone,
    email,
    notes: null,
    createdAt,
    updatedAt,
  };
}

const parents = {
  wanjiku: makeParent("par_1", "Wanjiku Kamau", "+254 723 456 789", "wanjiku.kamau@gmail.com"),
  daniel: makeParent("par_2", "Daniel Omondi", "+254 720 883 114", null),
  fatuma: makeParent("par_3", "Fatuma Hassan", "+254 711 209 553", "fatuma.hassan@yahoo.com"),
  joyce: makeParent("par_4", "Joyce Rotich", "+254 705 771 902", null),
  ibrahim: makeParent("par_5", "Ibrahim Abdi", "+254 722 640 187", null),
  anne: makeParent("par_6", "Anne Kariuki", "+254 733 512 460", "anne.kariuki@gmail.com"),
  david: makeParent("par_7", "David Mutua", "+254 700 318 672", null),
  grace: makeParent("par_8", "Grace Mwangi", "+254 721 954 038", "grace.mwangi@gmail.com"),
  halima: makeParent("par_9", "Halima Noor", "+254 710 467 925", null),
  peter: makeParent("par_10", "Peter Ochieng", "+254 726 180 349", null),
};

interface ChildSeed {
  id: string;
  parent: Parent;
  fullName: string;
  schoolName: string;
  grade: string;
  routeId: string;
  pickupPoint: string;
  monthlyFeeKes: number;
  paidKes: number;
  paymentStatus: PaymentStatus;
}

function makeChild(seed: ChildSeed): ChildRecord {
  const route = routes.find((item) => item.id === seed.routeId);
  const van = route?.vehicleId
    ? vehicles.find((item) => item.id === route.vehicleId)
    : undefined;

  return {
    id: seed.id,
    operatorId: operator.id,
    parentId: seed.parent.id,
    fullName: seed.fullName,
    schoolName: seed.schoolName,
    grade: seed.grade,
    routeId: seed.routeId,
    pickupPoint: seed.pickupPoint,
    monthlyFeeKes: seed.monthlyFeeKes,
    active: true,
    createdAt,
    updatedAt,
    parent: seed.parent,
    routeName: route?.name ?? null,
    vanRegistration: van?.registration ?? null,
    paymentStatus: seed.paymentStatus,
    balanceKes: seed.monthlyFeeKes - seed.paidKes,
  };
}

export const childrenSeed: ChildRecord[] = [
  makeChild({
    id: "child_1",
    parent: parents.wanjiku,
    fullName: "Zawadi Kamau",
    schoolName: "Riverside Primary School",
    grade: "Grade 4",
    routeId: "route_1",
    pickupPoint: "Westlands Shell",
    monthlyFeeKes: 6500,
    paidKes: 4000,
    paymentStatus: "partial",
  }),
  makeChild({
    id: "child_2",
    parent: parents.daniel,
    fullName: "Brian Omondi",
    schoolName: "Nairobi Primary School",
    grade: "Grade 6",
    routeId: "route_2",
    pickupPoint: "Karen Shopping Centre",
    monthlyFeeKes: 7000,
    paidKes: 0,
    paymentStatus: "overdue",
  }),
  makeChild({
    id: "child_3",
    parent: parents.fatuma,
    fullName: "Halima Hassan",
    schoolName: "Eastleigh Primary School",
    grade: "Grade 3",
    routeId: "route_3",
    pickupPoint: "Pumwani Road",
    monthlyFeeKes: 6000,
    paidKes: 6000,
    paymentStatus: "paid",
  }),
  makeChild({
    id: "child_4",
    parent: parents.joyce,
    fullName: "Kiprono Rotich",
    schoolName: "Langata West Primary",
    grade: "Grade 5",
    routeId: "route_5",
    pickupPoint: "Umoja Stage",
    monthlyFeeKes: 8000,
    paidKes: 0,
    paymentStatus: "overdue",
  }),
  makeChild({
    id: "child_5",
    parent: parents.ibrahim,
    fullName: "Amina Abdi",
    schoolName: "Kasarani Primary School",
    grade: "Grade 2",
    routeId: "route_3",
    pickupPoint: "Eastleigh 6th Avenue",
    monthlyFeeKes: 6500,
    paidKes: 3250,
    paymentStatus: "partial",
  }),
  makeChild({
    id: "child_6",
    parent: parents.anne,
    fullName: "Muthoni Kariuki",
    schoolName: "Kilimani Primary School",
    grade: "Grade 7",
    routeId: "route_4",
    pickupPoint: "Yaya Centre",
    monthlyFeeKes: 7500,
    paidKes: 7500,
    paymentStatus: "paid",
  }),
  makeChild({
    id: "child_7",
    parent: parents.david,
    fullName: "Kevin Mutua",
    schoolName: "Embakasi Garrison Primary",
    grade: "Grade 4",
    routeId: "route_5",
    pickupPoint: "Donholm Phase 4",
    monthlyFeeKes: 6000,
    paidKes: 0,
    paymentStatus: "overdue",
  }),
  makeChild({
    id: "child_8",
    parent: parents.grace,
    fullName: "Njeri Mwangi",
    schoolName: "Westlands Primary School",
    grade: "Grade 1",
    routeId: "route_1",
    pickupPoint: "Parklands Highridge",
    monthlyFeeKes: 6500,
    paidKes: 6500,
    paymentStatus: "paid",
  }),
  makeChild({
    id: "child_9",
    parent: parents.halima,
    fullName: "Mohamed Noor",
    schoolName: "Eastleigh Primary School",
    grade: "Grade 5",
    routeId: "route_3",
    pickupPoint: "Pangani Girls",
    monthlyFeeKes: 7000,
    paidKes: 2000,
    paymentStatus: "partial",
  }),
  makeChild({
    id: "child_10",
    parent: parents.peter,
    fullName: "Cynthia Achieng",
    schoolName: "Karen C Primary School",
    grade: "Grade 3",
    routeId: "route_2",
    pickupPoint: "Langata Cemetery",
    monthlyFeeKes: 6500,
    paidKes: 0,
    paymentStatus: "due_soon",
  }),
];

export const monthlyTotals: PeriodTotals = {
  expectedKes: childrenSeed.reduce((sum, child) => sum + child.monthlyFeeKes, 0),
  collectedKes: childrenSeed.reduce(
    (sum, child) => sum + (child.monthlyFeeKes - child.balanceKes),
    0,
  ),
  overdueKes: childrenSeed
    .filter((child) => child.paymentStatus === "overdue")
    .reduce((sum, child) => sum + child.balanceKes, 0),
};

export const termlyTotals: PeriodTotals = {
  expectedKes: monthlyTotals.expectedKes * 3,
  collectedKes: 121750,
  overdueKes: 39000,
};

const statusOrder: Record<PaymentStatus, number> = {
  overdue: 0,
  partial: 1,
  due_soon: 2,
  pending: 3,
  paid: 4,
};

export const followUps: FollowUp[] = childrenSeed
  .filter((child) => child.balanceKes > 0)
  .sort(
    (a, b) =>
      statusOrder[a.paymentStatus] - statusOrder[b.paymentStatus] ||
      b.balanceKes - a.balanceKes,
  )
  .slice(0, 5)
  .map((child) => ({
    childId: child.id,
    childName: child.fullName,
    parentName: child.parent.fullName,
    phone: child.parent.phone,
    routeName: child.routeName ?? "Unassigned",
    balanceKes: child.balanceKes,
    status: child.paymentStatus,
  }));

export const recentPayments: Payment[] = [
  {
    id: "pay_1",
    operatorId: operator.id,
    parentId: "par_3",
    childId: "child_3",
    period: "2026-12",
    amountKes: 6000,
    paidKes: 6000,
    status: "paid",
    channel: "mpesa",
    mpesaReceipt: "QGH4X7T2",
    dueDate: "2026-12-05",
    paidAt: "2026-12-08T10:12:00+03:00",
    notes: null,
    createdAt: "2026-12-08T10:12:00+03:00",
    updatedAt: "2026-12-08T10:12:00+03:00",
  },
  {
    id: "pay_2",
    operatorId: operator.id,
    parentId: "par_6",
    childId: "child_6",
    period: "2026-12",
    amountKes: 7500,
    paidKes: 7500,
    status: "paid",
    channel: "mpesa",
    mpesaReceipt: "QJK9M4L1",
    dueDate: "2026-12-05",
    paidAt: "2026-12-11T09:30:00+03:00",
    notes: null,
    createdAt: "2026-12-11T09:30:00+03:00",
    updatedAt: "2026-12-11T09:30:00+03:00",
  },
  {
    id: "pay_3",
    operatorId: operator.id,
    parentId: "par_8",
    childId: "child_8",
    period: "2026-12",
    amountKes: 6500,
    paidKes: 6500,
    status: "paid",
    channel: "cash",
    mpesaReceipt: null,
    dueDate: "2026-12-05",
    paidAt: "2026-12-13T09:05:00+03:00",
    notes: "Paid to driver Samuel.",
    createdAt: "2026-12-13T09:05:00+03:00",
    updatedAt: "2026-12-13T09:05:00+03:00",
  },
];

export const smsLogs: SmsLogWithRecipient[] = [
  {
    id: "sms_1",
    operatorId: operator.id,
    parentId: "par_1",
    childId: "child_1",
    paymentId: null,
    kind: "overdue_reminder",
    toPhone: "+254 723 456 789",
    message:
      "Habari Wanjiku, Zawadi's transport balance is KES 2,500. Pay via Paybill 4163029, acct ZAWADI-01. Asante, Baraka Shuttle.",
    status: "delivered",
    providerMessageId: "HB-88412",
    error: null,
    createdAt: "2026-12-13T07:42:00+03:00",
    parentName: "Wanjiku Kamau",
    childName: "Zawadi Kamau",
  },
  {
    id: "sms_2",
    operatorId: operator.id,
    parentId: "par_3",
    childId: "child_3",
    paymentId: "pay_1",
    kind: "payment_receipt",
    toPhone: "+254 711 209 553",
    message:
      "Payment received: KES 6,000 for Halima Hassan. M-Pesa receipt QGH4X7T2. Asante, Baraka Shuttle.",
    status: "delivered",
    providerMessageId: "HB-88367",
    error: null,
    createdAt: "2026-12-12T16:05:00+03:00",
    parentName: "Fatuma Hassan",
    childName: "Halima Hassan",
  },
  {
    id: "sms_3",
    operatorId: operator.id,
    parentId: "par_2",
    childId: "child_2",
    paymentId: null,
    kind: "overdue_reminder",
    toPhone: "+254 720 883 114",
    message:
      "Habari Daniel, Brian's transport fee of KES 7,000 is overdue. Pay via Paybill 4163029, acct BRIAN-02. Asante, Baraka Shuttle.",
    status: "sent",
    providerMessageId: "HB-88455",
    error: null,
    createdAt: "2026-12-13T08:10:00+03:00",
    parentName: "Daniel Omondi",
    childName: "Brian Omondi",
  },
  {
    id: "sms_4",
    operatorId: operator.id,
    parentId: "par_4",
    childId: "child_4",
    paymentId: null,
    kind: "overdue_reminder",
    toPhone: "+254 705 771 902",
    message:
      "Habari Joyce, Kiprono's transport fee of KES 8,000 is overdue. Pay via Paybill 4163029, acct KIPRONO-04. Asante, Baraka Shuttle.",
    status: "queued",
    providerMessageId: null,
    error: null,
    createdAt: "2026-12-13T08:12:00+03:00",
    parentName: "Joyce Rotich",
    childName: "Kiprono Rotich",
  },
  {
    id: "sms_5",
    operatorId: operator.id,
    parentId: "par_6",
    childId: "child_6",
    paymentId: "pay_2",
    kind: "payment_receipt",
    toPhone: "+254 733 512 460",
    message:
      "Payment received: KES 7,500 for Muthoni Kariuki. M-Pesa receipt QJK9M4L1. Asante, Baraka Shuttle.",
    status: "delivered",
    providerMessageId: "HB-88190",
    error: null,
    createdAt: "2026-12-11T09:30:00+03:00",
    parentName: "Anne Kariuki",
    childName: "Muthoni Kariuki",
  },
  {
    id: "sms_6",
    operatorId: operator.id,
    parentId: "par_7",
    childId: "child_7",
    paymentId: null,
    kind: "overdue_reminder",
    toPhone: "+254 700 318 672",
    message:
      "Habari David, Kevin's transport fee of KES 6,000 is overdue. Pay via Paybill 4163029, acct KEVIN-07. Asante, Baraka Shuttle.",
    status: "failed",
    providerMessageId: null,
    error: "Delivery failed: phone unreachable",
    createdAt: "2026-12-12T18:20:00+03:00",
    parentName: "David Mutua",
    childName: "Kevin Mutua",
  },
  {
    id: "sms_7",
    operatorId: operator.id,
    parentId: "par_5",
    childId: "child_5",
    paymentId: null,
    kind: "overdue_reminder",
    toPhone: "+254 722 640 187",
    message:
      "Habari Ibrahim, Amina's transport balance is KES 3,250. Pay via Paybill 4163029, acct AMINA-05. Asante, Baraka Shuttle.",
    status: "delivered",
    providerMessageId: "HB-88249",
    error: null,
    createdAt: "2026-12-12T11:15:00+03:00",
    parentName: "Ibrahim Abdi",
    childName: "Amina Abdi",
  },
  {
    id: "sms_8",
    operatorId: operator.id,
    parentId: "par_8",
    childId: "child_8",
    paymentId: "pay_3",
    kind: "payment_receipt",
    toPhone: "+254 721 954 038",
    message:
      "Payment received: KES 6,500 for Njeri Mwangi. Cash receipt CR-2041. Asante, Baraka Shuttle.",
    status: "sent",
    providerMessageId: "HB-88471",
    error: null,
    createdAt: "2026-12-13T09:05:00+03:00",
    parentName: "Grace Mwangi",
    childName: "Njeri Mwangi",
  },
  {
    id: "sms_9",
    operatorId: operator.id,
    parentId: "par_9",
    childId: "child_9",
    paymentId: null,
    kind: "overdue_reminder",
    toPhone: "+254 710 467 925",
    message:
      "Habari Halima, Mohamed's transport balance is KES 5,000. Pay via Paybill 4163029, acct MOHAMED-09. Asante, Baraka Shuttle.",
    status: "queued",
    providerMessageId: null,
    error: null,
    createdAt: "2026-12-13T08:15:00+03:00",
    parentName: "Halima Noor",
    childName: "Mohamed Noor",
  },
];

export const mpesaSettings: MpesaSettings = {
  paybillNumber: "4163029",
  paybillAccount: "BARAKA",
  tillNumber: "5247812",
};

export const hashbackSettings: HashbackSettings = {
  senderId: "BARAKA",
  creditBalance: 1240,
  overdueReminders: true,
  paymentReceipts: true,
};
