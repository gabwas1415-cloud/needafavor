export interface UserRow {
  id: string;
  name: string;
  initials: string;
  handle: string;
  email: string;
  password_hash: string;
  type: string;
  school: string | null;
  company: string | null;
  role: string | null;
  tagline: string | null;
  bio: string | null;
  favors_given: number;
  favors_received: number;
  created_at: string;
}

export interface FavorRow {
  id: string;
  title: string;
  description: string | null;
  category: string;
  subcategory: string | null;
  person_id: string;
  urgency: string;
  visibility: string;
  nda: number;
  status: string;
  created_at: string;
}

export interface ConnectionRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
  note: string | null;
  created_at: string;
}

export interface MessageRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  text: string;
  read: number;
  created_at: string;
}

export interface RatingRow {
  id: string;
  rater_id: string;
  rated_id: string;
  rating: number;
  comment: string | null;
  skill_endorsed: string | null;
  created_at: string;
}

export interface LedgerRow {
  id: string;
  from_user_id: string;
  to_user_id: string;
  description: string;
  category: string | null;
  subcategory: string | null;
  created_at: string;
}

export interface AuthPayload {
  userId: string;
  handle: string;
}