import { Container } from "./container";

export function DonationBanner() {
  return (
    <div className="bg-brand text-white">
      <Container className="flex min-h-11 items-center justify-center py-2 text-center">
        <p className="text-base text-balance">
          <span className="font-semibold">5% of every order</span> supports Hospital 57357.
        </p>
      </Container>
    </div>
  );
}
