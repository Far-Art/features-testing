import {ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ImsTooltip} from './ims-tooltip.directive';

@Component({
    imports: [ImsTooltip],
    template: `
        <button id="host" imsTooltip="Rounded to the nearest agora">₪12.34</button>
        <button id="elsewhere">Elsewhere</button>
    `
})
class TestHost {
}

@Component({
    imports: [ImsTooltip],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: '<button [imsTooltip]="message()">Previous</button>'
})
class ChangingMessageHost {
    readonly message = signal('Go to page 2');
}

describe('ImsTooltip', () => {
    let fixture: ComponentFixture<TestHost>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({imports: [TestHost]}).compileComponents();

        fixture = TestBed.createComponent(TestHost);
        fixture.detectChanges();
    });

    afterEach(() => {
        fixture.destroy();
        document.querySelectorAll('.cdk-overlay-container').forEach((element) => element.remove());
    });

    function element(id: string): HTMLElement {
        return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`)!;
    }

    /** The bubble on screen, if any. One fading out is not counted. */
    function shownTooltip(): HTMLElement | null {
        return document.querySelector<HTMLElement>('.ims-tooltip:not(.ims-tooltip--leaving)');
    }

    it('opens on keyboard focus and describes the host', () => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true}));
        element('host').focus();

        const tooltip = shownTooltip();
        expect(tooltip?.textContent?.trim()).toBe('Rounded to the nearest agora');
        expect(element('host').getAttribute('aria-describedby')).toBe(tooltip?.id);
    });

    it('stays closed on focus that follows a mouse press', () => {
        // The focus a dialog hands back to its opener when the user clicks one
        // of its actions: moved by script, with the pointer somewhere else.
        // `buttons` and `detail` make this a real press; the CDK counts one
        // without them as a screen reader's, which is keyboard input.
        element('elsewhere').dispatchEvent(
            new MouseEvent('mousedown', {bubbles: true, buttons: 1, detail: 1})
        );
        element('host').focus();

        expect(shownTooltip()).toBeNull();
        expect(element('host').hasAttribute('aria-describedby')).toBe(false);
    });

    it('stays closed on focus moved by script before any input', () => {
        element('host').focus();

        expect(shownTooltip()).toBeNull();
    });

    describe('when its text changes while it is open', () => {
        let changing: ComponentFixture<ChangingMessageHost>;
        /** Where the host reports itself to be, which jsdom does not lay out. */
        let hostTop: number;

        beforeEach(() => {
            vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
            vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800);
            changing = TestBed.createComponent(ChangingMessageHost);
            changing.detectChanges();

            hostTop = 400;
            const button = (changing.nativeElement as HTMLElement).querySelector('button')!;
            vi.spyOn(button, 'getBoundingClientRect').mockImplementation(() => new DOMRect(500, hostTop, 32, 32));
            document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true}));
            button.focus();
        });

        afterEach(() => {
            changing.destroy();
            vi.restoreAllMocks();
        });

        /** The edges the overlay is pinned to. */
        function placement(): string {
            const {top, bottom, left, right} = document.querySelector<HTMLElement>('.cdk-overlay-pane')!.style;
            return [top, bottom, left, right].join(' | ');
        }

        it('ends up at its host, though the host was elsewhere in the middle of the render', async () => {
            const opened = placement();

            hostTop = 550;
            changing.componentInstance.message.set('Go to page 1');
            changing.detectChanges();
            expect(shownTooltip()?.textContent?.trim()).toBe('Go to page 1');
            // Or the rest would pass without the tooltip following its host at all.
            expect(placement()).not.toBe(opened);

            hostTop = 400;
            await nextFrame();
            expect(placement()).toBe(opened);
        });

        it('stays closed when it closes before the next frame', async () => {
            changing.componentInstance.message.set('Go to page 1');
            changing.detectChanges();
            changing.componentInstance.message.set('');
            changing.detectChanges();
            await nextFrame();

            expect(shownTooltip()).toBeNull();
        });
    });
});

function nextFrame(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}
