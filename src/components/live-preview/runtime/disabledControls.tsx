import React from 'react';

export function disableControlTree(node:React.ReactNode, disabled = true):React.ReactNode {
    return React.Children.map(node,child=>{
        if(!React.isValidElement(child))return child;
        const props=child.props as any,patch:any={};
        if(disabled && typeof child.type==='string'&&['input','button','select','textarea','fieldset'].includes(child.type))patch.disabled=true;
        if(disabled && typeof child.type==='string'&&(props.tabIndex!==undefined||child.type==='a'))patch.tabIndex=-1;
        if(props.children!==undefined)patch.children=disableControlTree(props.children, disabled);
        return React.cloneElement(child as React.ReactElement<any>,patch);
    });
}
