import { Router, Request, Response } from 'express';

const router = Router();

const SKILL_TAXONOMY = [
  { id: 'academics', label: 'Academics & Tutoring', icon: '📚', subs: ['Math', 'Science', 'History', 'English / Writing', 'Foreign Languages', 'Test Prep (SAT/ACT/GRE)', 'Statistics', 'Economics', 'Law School Prep', 'Med School Prep'] },
  { id: 'tech', label: 'Tech & Coding', icon: '💻', subs: ['Web Development', 'Mobile Apps', 'Data Science / ML', 'Cybersecurity', 'IT Support', 'Hardware / Repairs', '3D Printing', 'Game Dev', 'Database Design', 'DevOps / Cloud'] },
  { id: 'career', label: 'Career & Business', icon: '💼', subs: ['Resume Review', 'LinkedIn Optimization', 'Interview Prep', 'Networking Intro', 'Pitch Deck Review', 'Business Planning', 'Market Research', 'Legal Advice (informal)', 'Finance / Investing', 'Mentorship'] },
  { id: 'creative', label: 'Creative & Media', icon: '🎨', subs: ['Graphic Design', 'Video Editing', 'Photography', 'Music Production', 'Copywriting', 'Social Media Content', 'UI/UX Design', 'Illustration', 'Podcast Editing', 'Brand Identity'] },
  { id: 'errands', label: 'Errands & Logistics', icon: '🛍', subs: ['Grocery Run', 'Prescription Pickup', 'Post Office / Shipping', 'Package Receiving', 'Printing / Copies', 'Notary Services', 'DMV Run', 'Airport Drop-off', 'Airport Pickup', 'General Errands'] },
  { id: 'transport', label: 'Transport & Rides', icon: '🚗', subs: ['Local Rides', 'Long Distance', 'Moving Help', 'Furniture Transport', 'Bike Loan', 'Car Loan', 'Airport Rides', 'Late Night Pickup'] },
  { id: 'home', label: 'Home & Living', icon: '🏠', subs: ['Cleaning Help', 'Cooking / Meal Prep', 'Furniture Assembly', 'Basic Repairs', 'Gardening', 'Plant Watering', 'Key Holding', 'Housesitting'] },
  { id: 'pets', label: 'Pet Care', icon: '🐾', subs: ['Dog Walking', 'Pet Sitting', 'Vet Transport', 'Grooming Advice', 'Pet Boarding', 'Aquarium Care'] },
  { id: 'wellness', label: 'Health & Wellness', icon: '🌿', subs: ['Workout Partner', 'Meal Accountability', 'Mental Health Chat', 'Yoga / Stretching', 'Running Partner', 'Nutritional Advice'] },
  { id: 'social', label: 'Social & Events', icon: '🎉', subs: ['Event Planning', 'Party Setup', 'Photographer for Events', 'Guest List Help', 'Venue Scout', 'Catering Coordination', 'Plus-one for Events'] },
];

// GET /api/skills  — skill taxonomy
router.get('/', (_req: Request, res: Response) => {
  res.json(SKILL_TAXONOMY);
});

export default router;