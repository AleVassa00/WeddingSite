import type { WeddingConfig } from "@/src/domain/wedding/types";
import type { RsvpService } from "../../application/rsvp/contracts";
import { useInvitationOpening } from "../hooks/useInvitationOpening";
import { GiftsSection } from "../components/GiftsSection";
import { HeroSection } from "../components/HeroSection";
import { InvitationGate } from "../components/InvitationGate";
import { LocationSection } from "../components/LocationSection";
import { RsvpSection } from "../components/RsvpSection";
import { WeddingCountdown } from "../components/WeddingCountdown";
import { WeddingFooter } from "../components/WeddingFooter";
import { WeddingPortrait } from "../components/WeddingPortrait";

interface WeddingInvitationViewProps {
  readonly config: WeddingConfig;
  readonly rsvpService: RsvpService;
  readonly invitationReference: string | null;
}

export function WeddingInvitationView({
  config,
  rsvpService,
  invitationReference,
}: WeddingInvitationViewProps) {
  const {
    phase,
    motion,
    isOpen,
    envelopeRef,
    cardRef,
    headingRef,
    startOpening,
    openImmediately,
  } = useInvitationOpening();

  return (
    <main
      className="site"
      data-phase={phase}
      data-opening={motion ? "" : undefined}
      style={motion}
    >
      {!isOpen && (
        <InvitationGate
          couple={config.couple}
          dateLabel={config.date?.compact ?? config.datePlaceholder}
          content={config.gate}
          envelopeRef={envelopeRef}
          isOpening={phase !== "CLOSED"}
          onStart={startOpening}
          onSkip={openImmediately}
        />
      )}
      <div inert={!isOpen}>
        <HeroSection
          couple={config.couple}
          date={config.date}
          datePlaceholder={config.datePlaceholder}
          content={config.hero}
          navigation={config.navigation}
          cardRef={cardRef}
          headingRef={headingRef}
          isOpen={isOpen}
          scrollTarget={config.date && config.ceremonyStartsAt ? "#giorno" : config.portrait ? "#foto" : "#luogo"}
        />
        {isOpen && config.date && config.ceremonyStartsAt && (
          <WeddingCountdown date={config.date} startsAt={config.ceremonyStartsAt} />
        )}
        {isOpen && config.portrait && (
          <WeddingPortrait couple={config.couple} date={config.date} photo={config.portrait} />
        )}
        <LocationSection locations={config.locations} />
        <RsvpSection content={config.rsvp} service={rsvpService} reference={invitationReference} />
        <GiftsSection content={config.gifts} />
        <WeddingFooter couple={config.couple} date={config.date} message={config.farewell} />
      </div>
    </main>
  );
}
