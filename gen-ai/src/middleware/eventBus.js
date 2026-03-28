class EventBus {
    constructor() {
        this.events = new Map();
    }

    on(event, callback) {
        if (!this.events.has(event)) {
            this.events.set(event, []);
        }
        this.events.get(event).push(callback);
    }

    emit(event, ...args) {
        if (this.events.has(event)) {
            for (let callback of this.events.get(event)) {
                callback(...args);
            }
        }
    }

    once(event, callback) {
        const onceCallback = (...args) => {
            callback(...args);
            this.emit(event);
        };
        this.on(event, onceCallback);
    }

    off(event, callback) {
        if (this.events.has(event)) {
            this.events.get(event).splice(this.events.get(event).indexOf(callback), 1);
        }
    }

}

export default EventBus;