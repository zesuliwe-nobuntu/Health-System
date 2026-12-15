
# Emergency Care Platform – Mobile Application

## 1. Overview

The Emergency Care Platform (ECP) mobile application is built using React Native and Expo with TypeScript.

The application supports two user experiences:
- Patients requesting emergency medical assistance.
- Ambulance crew members managing emergency assignments.

## 2. Application Architecture

The team decided to build ONE mobile application with separate role-based flows instead of developing two separate applications.

### Patient Flow
- Patients can request emergency assistance without creating an account.
- Patients can provide a callback number.
- The application can request GPS location permission.
- Patients can provide additional emergency information.

### Ambulance Crew Flow
- Crew members authenticate using their email address and password.
- Authentication tokens are stored securely.
- Authenticated crew members can access crew-related functionality.
- Crew members can respond to assignments and update emergency statuses.

### Web-only Users
The following roles use the web application in the MVP:
- Call centre operators.
- Hospital coordination staff.
- Clinical supervisors.

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| React Native | Mobile application development |
| Expo | Development and native application tooling |
| TypeScript | Type safety |
| React Navigation | Screen navigation |
| TanStack React Query | Server state management |
| Zustand | Client-side authentication state |
| Expo SecureStore | Secure token storage |
| Fetch API | Backend communication |

## 4. Project Structure

apps/mobile/
- App.tsx
- src/
  - components/
    - ErrorBoundary.tsx
  - navigation/
    - AppNavigator.tsx
  - screens/
    - auth/
      - CrewLoginScreen.tsx
    - patient/
      - PatientHomeScreen.tsx
    - crew/
      - CrewHomeScreen.tsx
  - services/
    - api/
      - client.ts
      - tokenStorage.ts
  - store/
    - authStore.ts
  - providers.tsx
  - QueryProvider.tsx

## 5. Navigation

React Navigation manages navigation between the mobile screens.

Current navigation routes:
- Home
- PatientHome
- CrewLogin
- CrewHome

The home screen allows users to select the patient or ambulance crew experience.

After successful crew authentication, the application navigates to the crew dashboard.

## 6. Authentication and Security

Crew authentication uses the backend login endpoint:

POST /auth/login

The login request contains:
- Email address
- Password

The backend returns:
- Access token
- Refresh token
- User information

Expo SecureStore is used to store authentication tokens securely.

Zustand maintains the current authentication state.

Patient emergency requests do not require an authenticated account.

## 7. API Integration

A typed API client is used to communicate with the backend.

The API base URL can be set in `apps/mobile/.env` with `EXPO_PUBLIC_API_URL`. For a physical phone, the patient screen can infer the computer's private LAN address from the Expo development server; an explicit variable overrides that inference:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.25:3001
```

Replace the example address with the API computer's current LAN IP. Keep the phone and computer on the same Wi-Fi, allow inbound port 3001 through the computer firewall, and restart Expo after changing the variable (`npx expo start --clear`). `localhost` is appropriate only when the app and API run on the same machine.

## 8. Application Providers

AppProviders wraps the application and provides TanStack React Query functionality.

Zustand manages authentication state without requiring a provider.

## 9. Development and Quality Checks

TypeScript can be checked using:

npx tsc --noEmit -p apps/mobile/tsconfig.json

Linting and CI verification are still to be completed.

Android and iOS simulator testing must also be verified.

## 10. Architecture Decision

The ECP MVP uses one React Native mobile application with role-based patient and ambulance crew experiences.

This approach keeps the mobile codebase unified while separating the functionality and navigation required by each user type.
