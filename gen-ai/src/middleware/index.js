import EventBus from './eventBus.js';
import plugins from '../plugins/index.js';

class Bridge {
    constructor(options) {
        this.options = options;
        this.eventBus = new EventBus();
        this.registerPlugins();
    }

    registerPlugins() {
        const { eventBus } = this;
        Object.values(plugins).forEach((plugin) => {
            plugin.install?.(eventBus);
        });
    }
};

export default Bridge;