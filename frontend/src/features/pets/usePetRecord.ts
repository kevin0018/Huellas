import { useOutletContext } from 'react-router-dom';
import { applicationServices } from '../../composition/applicationServices';
import { ApiError } from '../../shared/api/response';
import type { Pet } from '../../modules/pet/domain/Pet';

// Coalesce rapid revisits within this record. Never retain medical responses after
// leaving the record, or reuse them across a change to an event or a checkup.
function panelRequest<T>(read: () => Promise<T>, onDenied: (error: ApiError) => void) {
  let pending: Promise<T> | undefined;
  let freshUntil = 0;
  function reset() { pending = undefined; }
  function load() {
    if (!pending || Date.now() >= freshUntil) {
      freshUntil = Date.now() + 15_000;
      const request = read();
      pending = request;
      request.catch(error => {
        if (pending !== request) return;
        reset();
        if (error instanceof ApiError && [401, 403, 404].includes(error.status)) onDenied(error);
      });
    }
    return pending;
  }
  return { load, reset };
}

export function createPetRecord(pet: Pet, onDenied: (error: ApiError) => void) {
  const events = panelRequest(() => applicationServices.healthEvents.list(pet.id), onDenied);
  const plan = panelRequest(() => applicationServices.pets.getPetProcedures(pet.id), onDenied);
  return {
    pet,
    loadEvents: events.load,
    loadPlan: plan.load,
    invalidate() { events.reset(); plan.reset(); },
  };
}

export function usePetRecord() {
  return useOutletContext<ReturnType<typeof createPetRecord>>();
}
