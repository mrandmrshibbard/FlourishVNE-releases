export interface CommandSignature {
    sceneId: string;
    commandId: string;
    index: number;
    callFrame?: object;
}

export class CommandScheduler {
    private lastProcessed: CommandSignature | null = null;
    private epoch = 0;

    shouldProcess(signature: CommandSignature): boolean {
        if (!this.lastProcessed) {
            return true;
        }
        return !(
            this.lastProcessed.sceneId === signature.sceneId &&
            this.lastProcessed.commandId === signature.commandId &&
            this.lastProcessed.index === signature.index &&
            this.lastProcessed.callFrame === signature.callFrame
        );
    }

    markProcessed(signature: CommandSignature): void {
        this.lastProcessed = signature;
    }

    reset(): void {
        this.lastProcessed = null;
        this.epoch++;
    }

    currentEpoch(): number {
        return this.epoch;
    }

    isStaleEpoch(epoch: number): boolean {
        return epoch !== this.epoch;
    }

    alreadyAdvancedPast(currentIndex: number): boolean {
        if (!this.lastProcessed) {
            return false;
        }
        return this.lastProcessed.index > currentIndex;
    }

    getLastProcessed(): CommandSignature | null {
        return this.lastProcessed;
    }
}
