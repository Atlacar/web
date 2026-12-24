import {Component, t, useProps, xml} from "@odoo/owl";
import {
    assignDialogTestEnv,
    contains,
    defineModels,
    defineWebModels,
    fields,
    getService,
    models,
    mountWebClient,
    mountWithCleanup,
    onRpc,
} from "@web/../tests/web_test_helpers";
import {beforeEach, describe, expect, test} from "@odoo/hoot";
import {Dialog} from "@web/core/dialog/dialog";
import {animationFrame} from "@odoo/hoot-mock";
import {SelectCreateDialog} from "@web/views/view_dialogs/select_create_dialog";
import {browser} from "@web/core/browser/browser";

// Small screens open dialogs full screen, with a header that has no room for the toggle.
describe.current.tags("desktop");

class Partner extends models.Model {
    name = fields.Char();

    _records = [{id: 1, name: "Some partner"}];
    _views = {
        form: `<form><field name="name"/></form>`,
        list: `<list><field name="name"/></list>`,
        search: `<search><field name="name"/></search>`,
    };
}

defineWebModels();
defineModels([Partner]);

class Parent extends Component {
    static components = {Dialog};
    static template = xml`<Dialog size="'md'" title="'Test'">Hello</Dialog>`;
}

class LargeParent extends Component {
    static components = {Dialog};
    static template = xml`<Dialog size="'lg'" title="'Test'">Hello</Dialog>`;
}

// Renders the standard header in its own header slot, like the website editor's
// block dialog, without declaring the expand button among its components.
class OwnHeaderParent extends Component {
    static components = {Dialog};
    static template = xml`
        <Dialog title="this.props.title">
            <t t-set-slot="header" t-slot-scope="scope">
                <t t-call="web.Dialog.header" dismiss="scope.close"/>
            </t>
            Hello
        </Dialog>`;
    props = useProps({title: t.string().optional("Own header")});
}

beforeEach(() => {
    onRpc("ir.config_parameter", "get_web_dialog_size_config", () => ({
        default_maximize: false,
    }));
});

test("the user can maximize and restore a dialog", async () => {
    assignDialogTestEnv();
    await mountWithCleanup(Parent);
    expect(".modal-dialog.modal-md").toHaveCount(1);
    await contains(".dialog_button_extend").click();
    expect(".modal-dialog.modal-fs").toHaveCount(1);
    expect(browser.localStorage.getItem("odoo.web_dialog_size.value")).toBe("true");
    await contains(".dialog_button_restore").click();
    expect(".modal-dialog.modal-md").toHaveCount(1);
    expect(browser.localStorage.getItem("odoo.web_dialog_size.value")).toBe("false");
});

test("a stored preference opens the dialog maximized", async () => {
    browser.localStorage.setItem("odoo.web_dialog_size.value", "true");
    assignDialogTestEnv();
    await mountWithCleanup(LargeParent);
    expect(".modal-dialog.modal-fs").toHaveCount(1);
});

test("the server default maximizes dialogs without a stored preference", async () => {
    onRpc("ir.config_parameter", "get_web_dialog_size_config", () => ({
        default_maximize: true,
    }));
    assignDialogTestEnv();
    await mountWithCleanup(LargeParent);
    await animationFrame();
    expect(".modal-dialog.modal-fs").toHaveCount(1);
});

test("a dialog whose header is rendered by another component still opens", async () => {
    assignDialogTestEnv();
    await mountWithCleanup(OwnHeaderParent);
    expect(".modal-title").toHaveText("Own header");
    expect(".dialog_button_extend").toHaveCount(0);
});

test("a remembered maximized state leaves confirmation and alert dialogs small", async () => {
    browser.localStorage.setItem("odoo.web_dialog_size.value", "true");
    assignDialogTestEnv();
    await mountWithCleanup(Parent);
    expect(".modal-dialog.modal-md").toHaveCount(1);
    // ... but they can still be maximized by hand
    await contains(".dialog_button_extend").click();
    expect(".modal-dialog.modal-fs").toHaveCount(1);
});

test("the server default leaves small dialogs small", async () => {
    onRpc("ir.config_parameter", "get_web_dialog_size_config", () => ({
        default_maximize: true,
    }));
    assignDialogTestEnv();
    await mountWithCleanup(Parent);
    await animationFrame();
    expect(".modal-dialog.modal-md").toHaveCount(1);
    expect(browser.localStorage.getItem("odoo.web_dialog_size.value")).toBe("true");
});

test("the configuration is read once, not for every dialog", async () => {
    onRpc("ir.config_parameter", "get_web_dialog_size_config", () => {
        expect.step("config");
        return {default_maximize: false};
    });
    class TwoDialogs extends Component {
        static components = {Dialog};
        static template = xml`
            <Dialog title="'First'">Hello!</Dialog>
            <Dialog title="'Second'">Hello again!</Dialog>
        `;
    }
    assignDialogTestEnv();
    await mountWithCleanup(TwoDialogs);
    await animationFrame();
    expect.verifySteps(["config"]);
});

test("the toggle is available in action dialogs", async () => {
    await mountWebClient();
    await getService("action").doAction({
        type: "ir.actions.act_window",
        res_model: "partner",
        target: "new",
        views: [[false, "form"]],
    });
    await animationFrame();
    await contains(".o_dialog .dialog_button_extend").click();
    expect(".o_dialog .modal-dialog").toHaveClass("modal-fs");
    expect(".o_dialog .dialog_button_restore").toHaveCount(1);
});

test("the toggle is available in SelectCreateDialog (own header slot)", async () => {
    await mountWebClient();
    getService("dialog").add(SelectCreateDialog, {
        resModel: "partner",
        onSelected: () => undefined,
    });
    await animationFrame();
    await contains(".o_dialog .dialog_button_extend").click();
    expect(".o_dialog .modal-dialog").toHaveClass("modal-fs");
});
